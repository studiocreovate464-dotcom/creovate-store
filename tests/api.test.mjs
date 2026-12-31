#!/usr/bin/env node
/**
 * Integration & security test suite for Creovate Store API handlers.
 * Runs against an ephemeral in-process HTTP server with CREOVATE_DEV_LOCAL_DB=1
 * in a temporary working directory so repository files are never dirtied.
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creovate-test-'));
const prevCwd = process.cwd();
process.chdir(tmpDir);

// Configure test credentials before importing handlers
const salt = crypto.randomBytes(16).toString('hex');
const testPass = 'CreovateAdminTest#2026';
const hash = crypto.scryptSync(testPass, salt, 64).toString('hex');

process.env.CREOVATE_DEV_LOCAL_DB = '1';
process.env.ADMIN_USERNAME = 'testadmin';
process.env.ADMIN_PASSWORD_HASH = `scrypt$${salt}$${hash}`;
process.env.ADMIN_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
delete process.env.DATABASE_URL;
delete process.env.R2_ACCOUNT_ID;

const loadApi = (rel) => import(pathToFileURL(path.join(prevCwd, rel)).href);

const [
  healthMod,
  storeMod,
  analyticsPubMod,
  sitemapMod,
  authMod,
  productsMod,
  buildsMod,
  uploadsMod,
  settingsMod,
  adminAnalyticsMod,
] = await Promise.all([
  loadApi('api/health.js'),
  loadApi('api/store.js'),
  loadApi('api/analytics.js'),
  loadApi('api/sitemap.js'),
  loadApi('api/admin/auth.js'),
  loadApi('api/admin/products.js'),
  loadApi('api/admin/builds.js'),
  loadApi('api/admin/uploads.js'),
  loadApi('api/admin/settings.js'),
  loadApi('api/admin/analytics.js'),
]);

const routes = {
  '/api/health': healthMod.default,
  '/api/store': storeMod.default,
  '/api/analytics': analyticsPubMod.default,
  '/api/sitemap': sitemapMod.default,
  '/api/admin/auth': authMod.default,
  '/api/admin/products': productsMod.default,
  '/api/admin/builds': buildsMod.default,
  '/api/admin/uploads': uploadsMod.default,
  '/api/admin/settings': settingsMod.default,
  '/api/admin/analytics': adminAnalyticsMod.default,
};

const server = http.createServer(async (req, res) => {
  const pathname = (req.url || '/').split('?')[0];
  const fn = routes[pathname];
  if (!fn) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }
  await fn(req, res);
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

async function req(p, opts = {}) {
  const r = await fetch(`${baseUrl}${p}`, opts);
  const text = await r.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: r.status, headers: r.headers, text, json };
}

try {
  // 1. Health & initial catalogue
  const health = await req('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.services.auth.configured, true);
  assert.equal(health.json.services.storage.configured, false);

  const store = await req('/api/store');
  assert.equal(store.status, 200);
  assert.equal(store.json.products.length, 2);
  assert.equal(store.json.products[0].builds.length, 0);
  assert.equal(store.json.products[1].builds.length, 0);

  // 2. Admin routes protected without auth
  const unauthProd = await req('/api/admin/products');
  assert.equal(unauthProd.status, 401);
  const unauthSettings = await req('/api/admin/settings', { method: 'PUT', body: '{}' });
  assert.equal(unauthSettings.status, 401);

  // 3. Invalid login & rate limiting check
  for (let i = 0; i < 4; i += 1) {
    const bad = await req('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'testadmin', password: 'wrong' }),
    });
    assert.equal(bad.status, 401);
  }
  const fifthBad = await req('/api/admin/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'testadmin', password: 'wrong' }),
  });
  assert.equal(fifthBad.status, 429);

  // 4. Valid login (different username key or cleared) -> reset with fresh IP header
  const goodLogin = await req('/api/admin/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.55' },
    body: JSON.stringify({ username: 'testadmin', password: testPass }),
  });
  assert.equal(goodLogin.status, 200);
  assert.ok(goodLogin.json.csrfToken);
  const setCookie = goodLogin.headers.get('set-cookie');
  assert.ok(setCookie && setCookie.includes('creovate_admin_session='));
  assert.ok(setCookie.includes('HttpOnly'));
  const cookiePair = setCookie.split(';')[0];
  const csrf = goodLogin.json.csrfToken;

  // 5. CSRF enforcement on mutations
  const missingCsrf = await req('/api/admin/products', {
    method: 'POST',
    headers: { Cookie: cookiePair, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Should Fail' }),
  });
  assert.equal(missingCsrf.status, 403);

  // 6. Create, update, delete product
  const created = await req('/api/admin/products', {
    method: 'POST',
    headers: {
      Cookie: cookiePair,
      'X-CSRF-Token': csrf,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Circuit Lab Tool',
      productType: 'app',
      category: 'Tools and Applications',
      shortDescription: 'Diagnostic utility for Creovate builds.',
      platforms: ['Windows'],
      isPublished: true,
    }),
  });
  assert.equal(created.status, 201);
  const prodId = created.json.product.id;

  // 7. Build validation: reject invalid MediaFire folder URL & non-MediaFire host
  const badMfHost = await req('/api/admin/builds', {
    method: 'POST',
    headers: { Cookie: cookiePair, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productId: prodId,
      platform: 'Windows',
      releaseType: 'mediafire',
      version: '1.0.0',
      downloadUrl: 'https://evil.example.com/file.zip',
    }),
  });
  assert.equal(badMfHost.status, 400);

  const badMfFolder = await req('/api/admin/builds', {
    method: 'POST',
    headers: { Cookie: cookiePair, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productId: prodId,
      platform: 'Windows',
      releaseType: 'mediafire',
      version: '1.0.0',
      downloadUrl: 'https://www.mediafire.com/folder/abc123/builds',
    }),
  });
  assert.equal(badMfFolder.status, 400);

  const goodMf = await req('/api/admin/builds', {
    method: 'POST',
    headers: { Cookie: cookiePair, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      productId: prodId,
      platform: 'Windows',
      releaseType: 'mediafire',
      version: '1.0.0',
      fileSize: '420 MB',
      downloadUrl: 'https://www.mediafire.com/file/abc123xyz/circuit-lab.zip/file',
    }),
  });
  assert.equal(goodMf.status, 201);

  // 8. R2 upload returns honest 503 when unconfigured, while db_image_upload works seamlessly
  const r2Unconf = await req('/api/admin/uploads', {
    method: 'POST',
    headers: { Cookie: cookiePair, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'presign_put',
      category: 'build',
      fileFormat: 'apk',
      fileName: 'game.apk',
      contentType: 'application/vnd.android.package-archive',
      sizeBytes: 1024,
    }),
  });
  assert.equal(r2Unconf.status, 503);

  const samplePngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const dbImg = await req('/api/admin/uploads', {
    method: 'POST',
    headers: { Cookie: cookiePair, 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'db_image_upload',
      fileName: 'logo.png',
      contentType: 'image/png',
      dataBase64: samplePngBase64,
    }),
  });
  assert.equal(dbImg.status, 200);
  assert.ok(dbImg.json.publicUrl.startsWith('/api/store?media='));

  const fetchedImg = await req(dbImg.json.publicUrl);
  assert.equal(fetchedImg.status, 200);
  assert.equal(fetchedImg.headers.get('content-type'), 'image/png');

  // 9. Public analytics + sitemap check
  const ev = await req('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ productId: prodId, eventType: 'view' }),
  });
  assert.equal(ev.status, 200);

  const sitemap = await req('/api/sitemap');
  assert.equal(sitemap.status, 200);
  assert.ok(sitemap.text.includes('https://creovate.in.net/game/the-abandoned-hospital'));
  assert.ok(sitemap.text.includes('https://creovate.in.net/game/circuit-lab-tool'));

  // 10. Cleanup product
  const del = await req(`/api/admin/products?id=${prodId}`, {
    method: 'DELETE',
    headers: { Cookie: cookiePair, 'X-CSRF-Token': csrf },
  });
  assert.equal(del.status, 200);

  console.log('ALL API & SECURITY TESTS PASSED (10/10)');
} finally {
  server.close();
  process.chdir(prevCwd);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
