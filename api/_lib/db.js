/**
 * Database layer for Creovate Store.
 * Uses PostgreSQL via DATABASE_URL in production.
 * When DATABASE_URL is missing:
 *  - On Vercel / production: returns read-only initial catalogue for public reads
 *    and refuses admin writes with HTTP 503 (never fakes cloud persistence).
 *  - In local development (when CREOVATE_DEV_LOCAL_DB=1): uses .local-data/store.json
 *    so full CRUD and admin flows can be verified end-to-end locally.
 */

import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { HttpError } from './http.js';

let pgPool = null;
let schemaBootstrapped = false;

export function getInitialSeedData() {
  const now = '2026-12-31T00:00:00.000Z';
  return {
    settings: {
      id: 1,
      storeName: 'Creovate Store',
      brandLogoUrl: '/creovate-logo.webp',
      storeDescription:
        'Official game and application marketplace by Creovate Studio for Android, Windows, and Browser experiences.',
      featuredProductId: 1,
      heroTitle: 'Original worlds crafted by Creovate Studio.',
      heroSubtitle:
        'Explore upcoming titles, verified Android & Windows builds, and browser experiences in one trusted storefront.',
      contactEmail: 'support@creovate.in.net',
      supportUrl: 'https://creovate.in.net/contact',
      websiteUrl: 'https://creovate.in.net',
      gscVerification: '',
      updatedAt: now,
    },
    products: [
      {
        id: 1,
        slug: 'the-abandoned-hospital',
        name: 'The Abandoned Hospital',
        productType: 'game',
        category: 'Horror',
        genre: 'First-person horror escape',
        developer: 'Creovate Studio',
        shortDescription:
          'Escape an abandoned hospital while uncovering its hidden story.',
        fullDescription:
          'Escape an abandoned hospital while uncovering its hidden story. Navigate dark corridors, inspect scattered medical records, solve environmental puzzles, and survive the silence of a forgotten ward. Planned for both Windows desktop and Android mobile devices.',
        platforms: ['Windows', 'Android'],
        iconUrl: '/assets/abandoned-hospital-icon.png',
        bannerUrl: '/assets/hospital-banner.svg',
        screenshots: [],
        version: 'TBA',
        fileSize: 'TBA',
        releaseDate: 'Coming Soon',
        minRequirements: {
          os: 'Windows 10 (64-bit) / Android 10+',
          processor: 'Intel Core i3 or Snapdragon 680',
          memory: '4 GB RAM',
          graphics: 'DirectX 11 / Adreno 610',
          storage: '2 GB available space',
        },
        recRequirements: {
          os: 'Windows 11 (64-bit) / Android 12+',
          processor: 'Intel Core i5 or Snapdragon 778G',
          memory: '8 GB RAM',
          graphics: 'GTX 1050 Ti / Adreno 642L',
          storage: '4 GB SSD space',
        },
        changelog: [],
        ratingAverage: null,
        ratingCount: 0,
        isPublished: true,
        isFeatured: true,
        isTrending: true,
        releaseStatus: 'coming_soon',
        viewCount: 0,
        downloadCount: 0,
        createdAt: now,
        updatedAt: now,
        builds: [],
      },
      {
        id: 2,
        slug: 'wild-frontier',
        name: 'Wild Frontier',
        productType: 'game',
        category: 'Survival',
        genre: '3D survival/adventure',
        developer: 'Creovate Studio',
        shortDescription:
          'Explore a wilderness environment in an immersive survival experience.',
        fullDescription:
          'Explore a wilderness environment in an immersive survival experience. Gather natural resources, adapt to shifting weather, craft essential tools, and chart uncharted terrain across valleys and ridges in a grounded 3D world.',
        platforms: ['Windows', 'Android'],
        iconUrl: '/assets/wild-frontier-icon.svg',
        bannerUrl: '/assets/wild-frontier-banner.svg',
        screenshots: [],
        version: 'TBA',
        fileSize: 'TBA',
        releaseDate: 'Coming Soon',
        minRequirements: {
          os: 'Windows 10 (64-bit) / Android 10+',
          processor: 'Intel Core i3 or equivalent ARM64',
          memory: '4 GB RAM',
          graphics: 'OpenGL 3.3 / Vulkan 1.1',
          storage: '2.5 GB available space',
        },
        recRequirements: {
          os: 'Windows 11 (64-bit) / Android 12+',
          processor: 'Intel Core i5 / Ryzen 5 or Snapdragon 8-series',
          memory: '8 GB RAM',
          graphics: 'GTX 1650 or equivalent',
          storage: '5 GB SSD space',
        },
        changelog: [],
        ratingAverage: null,
        ratingCount: 0,
        isPublished: true,
        isFeatured: false,
        isTrending: true,
        releaseStatus: 'coming_soon',
        viewCount: 0,
        downloadCount: 0,
        createdAt: now,
        updatedAt: now,
        builds: [],
      },
    ],
    analyticsEvents: [],
    activityLogs: [],
    mediaAssets: [],
    nextIds: { product: 3, build: 1, event: 1, log: 1, media: 1 },
  };
}

function isLocalDevDbEnabled() {
  if (process.env.VERCEL === '1') return false;
  return process.env.CREOVATE_DEV_LOCAL_DB === '1';
}

function getLocalDbPath() {
  return path.join(process.cwd(), '.local-data', 'creovate-dev.json');
}

function readLocalDb() {
  const filePath = getLocalDbPath();
  if (!fs.existsSync(filePath)) {
    const seed = getInitialSeedData();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function writeLocalDb(data) {
  const filePath = getLocalDbPath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export function getDatabaseStatus() {
  const hasUrl = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
  if (hasUrl) {
    return {
      configured: true,
      mode: 'postgresql',
      missingEnv: [],
    };
  }
  if (isLocalDevDbEnabled()) {
    return {
      configured: false,
      mode: 'local-dev-file',
      missingEnv: ['DATABASE_URL'],
    };
  }
  return {
    configured: false,
    mode: 'unconfigured',
    missingEnv: ['DATABASE_URL'],
  };
}

export function getPgPool() {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 20000,
      ssl: url.includes('sslmode=disable') ? false : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'Creovate Store',
  brand_logo_url TEXT NOT NULL DEFAULT '/creovate-logo.webp',
  store_description TEXT NOT NULL DEFAULT '',
  featured_product_id INTEGER,
  hero_title TEXT NOT NULL DEFAULT '',
  hero_subtitle TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT 'support@creovate.in.net',
  support_url TEXT NOT NULL DEFAULT 'https://creovate.in.net/contact',
  website_url TEXT NOT NULL DEFAULT 'https://creovate.in.net',
  gsc_verification TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  product_type TEXT NOT NULL DEFAULT 'game',
  category TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT '',
  developer TEXT NOT NULL DEFAULT 'Creovate Studio',
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
  icon_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  version TEXT NOT NULL DEFAULT 'TBA',
  file_size TEXT NOT NULL DEFAULT 'TBA',
  release_date TEXT NOT NULL DEFAULT 'TBA',
  min_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  rec_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  changelog JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating_average NUMERIC(3, 2),
  rating_count INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  release_status TEXT NOT NULL DEFAULT 'coming_soon',
  view_count INTEGER NOT NULL DEFAULT 0,
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_builds (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  release_type TEXT NOT NULL,
  file_format TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL,
  file_size TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT,
  file_name TEXT NOT NULL DEFAULT '',
  download_url TEXT NOT NULL,
  storage_key TEXT NOT NULL DEFAULT '',
  checksum_sha256 TEXT NOT NULL DEFAULT '',
  release_notes TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  build_id INTEGER REFERENCES product_builds(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT '',
  user_agent_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS login_rate_limits (
  rate_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  first_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  blocked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS media_assets (
  id SERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

export async function ensurePgSchemaAndSeed(pool) {
  if (!pool || schemaBootstrapped) return;
  await pool.query(BOOTSTRAP_SQL);

  const settingsRes = await pool.query('SELECT id FROM store_settings WHERE id = 1');
  const seed = getInitialSeedData();
  if (settingsRes.rowCount === 0) {
    const s = seed.settings;
    await pool.query(
      `INSERT INTO store_settings
       (id, store_name, brand_logo_url, store_description, hero_title, hero_subtitle, contact_email, support_url, website_url, gsc_verification)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO NOTHING`,
      [
        s.storeName,
        s.brandLogoUrl,
        s.storeDescription,
        s.heroTitle,
        s.heroSubtitle,
        s.contactEmail,
        s.supportUrl,
        s.websiteUrl,
        s.gscVerification,
      ]
    );
  }

  const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM products');
  if (countRes.rows[0].cnt === 0) {
    for (const p of seed.products) {
      const inserted = await pool.query(
        `INSERT INTO products (
          slug, name, product_type, category, genre, developer,
          short_description, full_description, platforms, icon_url, banner_url,
          screenshots, version, file_size, release_date, min_requirements,
          rec_requirements, changelog, is_published, is_featured, is_trending, release_status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12::jsonb,$13,$14,$15,$16::jsonb,$17::jsonb,$18::jsonb,$19,$20,$21,$22)
        ON CONFLICT (slug) DO NOTHING
        RETURNING id`,
        [
          p.slug,
          p.name,
          p.productType,
          p.category,
          p.genre,
          p.developer,
          p.shortDescription,
          p.fullDescription,
          JSON.stringify(p.platforms),
          p.iconUrl,
          p.bannerUrl,
          JSON.stringify(p.screenshots),
          p.version,
          p.fileSize,
          p.releaseDate,
          JSON.stringify(p.minRequirements),
          JSON.stringify(p.recRequirements),
          JSON.stringify(p.changelog),
          p.isPublished,
          p.isFeatured,
          p.isTrending,
          p.releaseStatus,
        ]
      );
      if (p.isFeatured && inserted.rows[0]) {
        await pool.query(
          'UPDATE store_settings SET featured_product_id = $1 WHERE id = 1 AND featured_product_id IS NULL',
          [inserted.rows[0].id]
        );
      }
    }
  }

  schemaBootstrapped = true;
}

function mapPgSettings(row) {
  return {
    id: row.id,
    storeName: row.store_name,
    brandLogoUrl: row.brand_logo_url || '/creovate-logo.webp',
    storeDescription: row.store_description,
    featuredProductId: row.featured_product_id,
    heroTitle: row.hero_title,
    heroSubtitle: row.hero_subtitle,
    contactEmail: row.contact_email,
    supportUrl: row.support_url,
    websiteUrl: row.website_url,
    gscVerification: row.gsc_verification || '',
    updatedAt: row.updated_at,
  };
}

function mapPgBuild(row) {
  return {
    id: row.id,
    productId: row.product_id,
    platform: row.platform,
    releaseType: row.release_type,
    fileFormat: row.file_format,
    version: row.version,
    fileSize: row.file_size,
    fileSizeBytes: row.file_size_bytes ? Number(row.file_size_bytes) : null,
    fileName: row.file_name,
    downloadUrl: row.download_url,
    storageKey: row.storage_key,
    checksumSha256: row.checksum_sha256,
    releaseNotes: row.release_notes,
    isEnabled: row.is_enabled,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPgProduct(row, builds = []) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    productType: row.product_type,
    category: row.category,
    genre: row.genre,
    developer: row.developer,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    platforms: Array.isArray(row.platforms) ? row.platforms : [],
    iconUrl: row.icon_url,
    bannerUrl: row.banner_url,
    screenshots: Array.isArray(row.screenshots) ? row.screenshots : [],
    version: row.version,
    fileSize: row.file_size,
    releaseDate: row.release_date,
    minRequirements: row.min_requirements || {},
    recRequirements: row.rec_requirements || {},
    changelog: Array.isArray(row.changelog) ? row.changelog : [],
    ratingAverage: row.rating_average !== null ? Number(row.rating_average) : null,
    ratingCount: Number(row.rating_count || 0),
    isPublished: Boolean(row.is_published),
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    releaseStatus: row.release_status,
    viewCount: Number(row.view_count || 0),
    downloadCount: Number(row.download_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    builds,
  };
}

function assertWritableBackend() {
  const status = getDatabaseStatus();
  if (status.mode === 'unconfigured') {
    throw new HttpError(
      503,
      'Persistent database is not configured. Configure DATABASE_URL to enable admin mutations.',
      { missingEnv: ['DATABASE_URL'] }
    );
  }
  return status;
}

export async function getPublicStoreData() {
  const status = getDatabaseStatus();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const [settingsRes, productsRes, buildsRes] = await Promise.all([
      pool.query('SELECT * FROM store_settings WHERE id = 1'),
      pool.query('SELECT * FROM products WHERE is_published = TRUE ORDER BY is_featured DESC, updated_at DESC, id ASC'),
      pool.query('SELECT * FROM product_builds WHERE is_enabled = TRUE ORDER BY id ASC'),
    ]);

    const buildsByProduct = new Map();
    for (const b of buildsRes.rows.map(mapPgBuild)) {
      if (!buildsByProduct.has(b.productId)) buildsByProduct.set(b.productId, []);
      buildsByProduct.get(b.productId).push(b);
    }

    const products = productsRes.rows.map((row) => mapPgProduct(row, buildsByProduct.get(row.id) || []));
    const settings = settingsRes.rows[0] ? mapPgSettings(settingsRes.rows[0]) : getInitialSeedData().settings;
    return { settings, products, databaseStatus: status };
  }

  const data = status.mode === 'local-dev-file' ? readLocalDb() : getInitialSeedData();
  const products = data.products
    .filter((p) => p.isPublished)
    .map((p) => ({
      ...p,
      builds: (p.builds || []).filter((b) => b.isEnabled),
    }));
  return { settings: data.settings, products, databaseStatus: status };
}

export async function getAdminProductsData() {
  const status = getDatabaseStatus();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const [productsRes, buildsRes] = await Promise.all([
      pool.query('SELECT * FROM products ORDER BY updated_at DESC, id DESC'),
      pool.query('SELECT * FROM product_builds ORDER BY id ASC'),
    ]);
    const buildsByProduct = new Map();
    for (const b of buildsRes.rows.map(mapPgBuild)) {
      if (!buildsByProduct.has(b.productId)) buildsByProduct.set(b.productId, []);
      buildsByProduct.get(b.productId).push(b);
    }
    return {
      products: productsRes.rows.map((row) => mapPgProduct(row, buildsByProduct.get(row.id) || [])),
      databaseStatus: status,
    };
  }

  const data = status.mode === 'local-dev-file' ? readLocalDb() : getInitialSeedData();
  return { products: data.products, databaseStatus: status };
}

export async function logAdminActivity(actor, action, entityType, entityId, summary) {
  const pool = getPgPool();
  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    await pool.query(
      'INSERT INTO admin_activity_logs (actor, action, entity_type, entity_id, summary) VALUES ($1,$2,$3,$4,$5)',
      [actor, action, entityType, String(entityId || ''), summary]
    );
    return;
  }
  if (isLocalDevDbEnabled()) {
    const data = readLocalDb();
    data.activityLogs.unshift({
      id: data.nextIds.log++,
      actor,
      action,
      entityType,
      entityId: String(entityId || ''),
      summary,
      createdAt: new Date().toISOString(),
    });
    data.activityLogs = data.activityLogs.slice(0, 100);
    writeLocalDb(data);
  }
}

export async function createProduct(payload, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query(
      `INSERT INTO products (
        slug, name, product_type, category, genre, developer,
        short_description, full_description, platforms, icon_url, banner_url,
        screenshots, version, file_size, release_date, min_requirements,
        rec_requirements, changelog, is_published, is_featured, is_trending, release_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12::jsonb,$13,$14,$15,$16::jsonb,$17::jsonb,$18::jsonb,$19,$20,$21,$22)
      RETURNING *`,
      [
        payload.slug,
        payload.name,
        payload.productType,
        payload.category,
        payload.genre,
        payload.developer,
        payload.shortDescription,
        payload.fullDescription,
        JSON.stringify(payload.platforms),
        payload.iconUrl,
        payload.bannerUrl,
        JSON.stringify(payload.screenshots),
        payload.version,
        payload.fileSize,
        payload.releaseDate,
        JSON.stringify(payload.minRequirements),
        JSON.stringify(payload.recRequirements),
        JSON.stringify(payload.changelog),
        payload.isPublished,
        payload.isFeatured,
        payload.isTrending,
        payload.releaseStatus,
      ]
    );
    const created = mapPgProduct(res.rows[0], []);
    await logAdminActivity(actor, 'create_product', 'product', created.id, `Created product "${created.name}"`);
    return created;
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    if (data.products.some((p) => p.slug === payload.slug)) {
      throw new HttpError(409, 'A product with this slug already exists');
    }
    const now = new Date().toISOString();
    const created = {
      id: data.nextIds.product++,
      ...payload,
      ratingAverage: null,
      ratingCount: 0,
      viewCount: 0,
      downloadCount: 0,
      createdAt: now,
      updatedAt: now,
      builds: [],
    };
    data.products.unshift(created);
    writeLocalDb(data);
    await logAdminActivity(actor, 'create_product', 'product', created.id, `Created product "${created.name}"`);
    return created;
  }
}

export async function updateProduct(id, payload, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query(
      `UPDATE products SET
        slug = $2,
        name = $3,
        product_type = $4,
        category = $5,
        genre = $6,
        developer = $7,
        short_description = $8,
        full_description = $9,
        platforms = $10::jsonb,
        icon_url = $11,
        banner_url = $12,
        screenshots = $13::jsonb,
        version = $14,
        file_size = $15,
        release_date = $16,
        min_requirements = $17::jsonb,
        rec_requirements = $18::jsonb,
        changelog = $19::jsonb,
        is_published = $20,
        is_featured = $21,
        is_trending = $22,
        release_status = $23,
        updated_at = NOW()
      WHERE id = $1
      RETURNING *`,
      [
        id,
        payload.slug,
        payload.name,
        payload.productType,
        payload.category,
        payload.genre,
        payload.developer,
        payload.shortDescription,
        payload.fullDescription,
        JSON.stringify(payload.platforms),
        payload.iconUrl,
        payload.bannerUrl,
        JSON.stringify(payload.screenshots),
        payload.version,
        payload.fileSize,
        payload.releaseDate,
        JSON.stringify(payload.minRequirements),
        JSON.stringify(payload.recRequirements),
        JSON.stringify(payload.changelog),
        payload.isPublished,
        payload.isFeatured,
        payload.isTrending,
        payload.releaseStatus,
      ]
    );
    if (!res.rows[0]) throw new HttpError(404, 'Product not found');
    const buildsRes = await pool.query('SELECT * FROM product_builds WHERE product_id = $1 ORDER BY id ASC', [id]);
    const updated = mapPgProduct(res.rows[0], buildsRes.rows.map(mapPgBuild));
    await logAdminActivity(actor, 'update_product', 'product', id, `Updated "${updated.name}"`);
    return updated;
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    const idx = data.products.findIndex((p) => p.id === Number(id));
    if (idx === -1) throw new HttpError(404, 'Product not found');
    if (data.products.some((p) => p.slug === payload.slug && p.id !== Number(id))) {
      throw new HttpError(409, 'Another product already uses this slug');
    }
    const updated = {
      ...data.products[idx],
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    data.products[idx] = updated;
    writeLocalDb(data);
    await logAdminActivity(actor, 'update_product', 'product', id, `Updated "${updated.name}"`);
    return updated;
  }
}

export async function deleteProduct(id, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id, name', [id]);
    if (!res.rows[0]) throw new HttpError(404, 'Product not found');
    await logAdminActivity(actor, 'delete_product', 'product', id, `Deleted "${res.rows[0].name}"`);
    return { deletedId: Number(id) };
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    const target = data.products.find((p) => p.id === Number(id));
    if (!target) throw new HttpError(404, 'Product not found');
    data.products = data.products.filter((p) => p.id !== Number(id));
    if (data.settings.featuredProductId === Number(id)) {
      data.settings.featuredProductId = data.products[0]?.id || null;
    }
    writeLocalDb(data);
    await logAdminActivity(actor, 'delete_product', 'product', id, `Deleted "${target.name}"`);
    return { deletedId: Number(id) };
  }
}

export async function createBuild(payload, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const prod = await pool.query('SELECT id, name FROM products WHERE id = $1', [payload.productId]);
    if (!prod.rows[0]) throw new HttpError(404, 'Target product not found');

    const res = await pool.query(
      `INSERT INTO product_builds (
        product_id, platform, release_type, file_format, version,
        file_size, file_size_bytes, file_name, download_url, storage_key,
        checksum_sha256, release_notes, is_enabled
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      RETURNING *`,
      [
        payload.productId,
        payload.platform,
        payload.releaseType,
        payload.fileFormat,
        payload.version,
        payload.fileSize,
        payload.fileSizeBytes || null,
        payload.fileName,
        payload.downloadUrl,
        payload.storageKey,
        payload.checksumSha256,
        payload.releaseNotes,
        payload.isEnabled,
      ]
    );

    if (payload.isEnabled) {
      await pool.query(
        `UPDATE products
         SET release_status = 'available', version = $2, file_size = $3, updated_at = NOW()
         WHERE id = $1`,
        [payload.productId, payload.version, payload.fileSize || 'Available']
      );
    }

    const created = mapPgBuild(res.rows[0]);
    await logAdminActivity(
      actor,
      'create_build',
      'build',
      created.id,
      `Added ${created.platform} (${created.releaseType}) v${created.version} for "${prod.rows[0].name}"`
    );
    return created;
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    const prod = data.products.find((p) => p.id === Number(payload.productId));
    if (!prod) throw new HttpError(404, 'Target product not found');
    const now = new Date().toISOString();
    const created = {
      id: data.nextIds.build++,
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    prod.builds = prod.builds || [];
    prod.builds.push(created);
    if (created.isEnabled) {
      prod.releaseStatus = 'available';
      prod.version = created.version;
      if (created.fileSize) prod.fileSize = created.fileSize;
      prod.updatedAt = now;
    }
    writeLocalDb(data);
    await logAdminActivity(
      actor,
      'create_build',
      'build',
      created.id,
      `Added ${created.platform} (${created.releaseType}) v${created.version} for "${prod.name}"`
    );
    return created;
  }
}

export async function updateBuild(id, updates, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query(
      `UPDATE product_builds SET
        is_enabled = COALESCE($2, is_enabled),
        version = COALESCE($3, version),
        file_size = COALESCE($4, file_size),
        release_notes = COALESCE($5, release_notes),
        download_url = COALESCE($6, download_url),
        updated_at = NOW()
      WHERE id = $1
      RETURNING *`,
      [
        id,
        updates.isEnabled,
        updates.version,
        updates.fileSize,
        updates.releaseNotes,
        updates.downloadUrl,
      ]
    );
    if (!res.rows[0]) throw new HttpError(404, 'Build not found');
    const updated = mapPgBuild(res.rows[0]);

    const enabledCount = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM product_builds WHERE product_id = $1 AND is_enabled = TRUE',
      [updated.productId]
    );
    await pool.query(
      'UPDATE products SET release_status = $2, updated_at = NOW() WHERE id = $1',
      [updated.productId, enabledCount.rows[0].cnt > 0 ? 'available' : 'coming_soon']
    );

    await logAdminActivity(actor, 'update_build', 'build', id, `Updated build #${id} (${updated.platform})`);
    return updated;
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    let targetBuild = null;
    let targetProd = null;
    for (const p of data.products) {
      const b = (p.builds || []).find((item) => item.id === Number(id));
      if (b) {
        targetBuild = b;
        targetProd = p;
        break;
      }
    }
    if (!targetBuild) throw new HttpError(404, 'Build not found');
    Object.assign(targetBuild, updates, { updatedAt: new Date().toISOString() });
    const hasEnabled = targetProd.builds.some((b) => b.isEnabled);
    targetProd.releaseStatus = hasEnabled ? 'available' : 'coming_soon';
    writeLocalDb(data);
    await logAdminActivity(actor, 'update_build', 'build', id, `Updated build #${id} (${targetBuild.platform})`);
    return targetBuild;
  }
}

export async function deleteBuild(id, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query('DELETE FROM product_builds WHERE id = $1 RETURNING id, product_id, platform', [id]);
    if (!res.rows[0]) throw new HttpError(404, 'Build not found');
    const productId = res.rows[0].product_id;
    const enabledCount = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM product_builds WHERE product_id = $1 AND is_enabled = TRUE',
      [productId]
    );
    await pool.query(
      'UPDATE products SET release_status = $2, updated_at = NOW() WHERE id = $1',
      [productId, enabledCount.rows[0].cnt > 0 ? 'available' : 'coming_soon']
    );
    await logAdminActivity(actor, 'delete_build', 'build', id, `Deleted ${res.rows[0].platform} build #${id}`);
    return { deletedId: Number(id) };
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    let deleted = false;
    for (const p of data.products) {
      const before = (p.builds || []).length;
      p.builds = (p.builds || []).filter((b) => b.id !== Number(id));
      if (p.builds.length !== before) {
        deleted = true;
        p.releaseStatus = p.builds.some((b) => b.isEnabled) ? 'available' : 'coming_soon';
        break;
      }
    }
    if (!deleted) throw new HttpError(404, 'Build not found');
    writeLocalDb(data);
    await logAdminActivity(actor, 'delete_build', 'build', id, `Deleted build #${id}`);
    return { deletedId: Number(id) };
  }
}

export async function updateStoreSettings(payload, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query(
      `UPDATE store_settings SET
        store_name = $1,
        brand_logo_url = $2,
        store_description = $3,
        featured_product_id = $4,
        hero_title = $5,
        hero_subtitle = $6,
        contact_email = $7,
        support_url = $8,
        website_url = $9,
        gsc_verification = $10,
        updated_at = NOW()
      WHERE id = 1
      RETURNING *`,
      [
        payload.storeName,
        payload.brandLogoUrl,
        payload.storeDescription,
        payload.featuredProductId || null,
        payload.heroTitle,
        payload.heroSubtitle,
        payload.contactEmail,
        payload.supportUrl,
        payload.websiteUrl,
        payload.gscVerification,
      ]
    );
    await logAdminActivity(actor, 'update_settings', 'settings', '1', 'Updated store settings');
    return mapPgSettings(res.rows[0]);
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    data.settings = {
      ...data.settings,
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    writeLocalDb(data);
    await logAdminActivity(actor, 'update_settings', 'settings', '1', 'Updated store settings');
    return data.settings;
  }
}

export async function recordAnalyticsEvent({ productId, buildId = null, eventType, platform = '', userAgent = '' }) {
  const status = getDatabaseStatus();
  const pool = getPgPool();
  const uaSummary = String(userAgent || '').slice(0, 140);

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    await pool.query(
      'INSERT INTO analytics_events (product_id, build_id, event_type, platform, user_agent_summary) VALUES ($1,$2,$3,$4,$5)',
      [productId, buildId, eventType, platform, uaSummary]
    );
    if (eventType === 'view') {
      await pool.query('UPDATE products SET view_count = view_count + 1 WHERE id = $1', [productId]);
    } else if (eventType === 'download') {
      await pool.query('UPDATE products SET download_count = download_count + 1 WHERE id = $1', [productId]);
    }
    return { recorded: true };
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    const prod = data.products.find((p) => p.id === Number(productId));
    if (!prod) return { recorded: false };
    data.analyticsEvents.unshift({
      id: data.nextIds.event++,
      productId: Number(productId),
      productName: prod.name,
      buildId: buildId ? Number(buildId) : null,
      eventType,
      platform,
      userAgentSummary: uaSummary,
      createdAt: new Date().toISOString(),
    });
    data.analyticsEvents = data.analyticsEvents.slice(0, 500);
    if (eventType === 'view') prod.viewCount = (prod.viewCount || 0) + 1;
    if (eventType === 'download') prod.downloadCount = (prod.downloadCount || 0) + 1;
    writeLocalDb(data);
    return { recorded: true };
  }

  return { recorded: false };
}

export async function getAdminAnalyticsData() {
  const status = getDatabaseStatus();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const [productsRes, eventsRes, logsRes, platformRes] = await Promise.all([
      pool.query('SELECT id, name, slug, is_published, release_status, view_count, download_count FROM products ORDER BY download_count DESC, view_count DESC'),
      pool.query(
        `SELECT e.id, e.product_id, p.name AS product_name, e.event_type, e.platform, e.created_at
         FROM analytics_events e
         LEFT JOIN products p ON p.id = e.product_id
         ORDER BY e.created_at DESC
         LIMIT 40`
      ),
      pool.query('SELECT id, actor, action, entity_type, entity_id, summary, created_at FROM admin_activity_logs ORDER BY created_at DESC LIMIT 30'),
      pool.query(
        `SELECT COALESCE(NULLIF(platform, ''), 'Web') AS platform, COUNT(*)::int AS count
         FROM analytics_events
         WHERE event_type = 'download'
         GROUP BY 1
         ORDER BY count DESC`
      ),
    ]);

    const products = productsRes.rows;
    const summary = {
      totalProducts: products.length,
      publishedProducts: products.filter((p) => p.is_published).length,
      draftProducts: products.filter((p) => !p.is_published).length,
      totalDownloads: products.reduce((sum, p) => sum + Number(p.download_count || 0), 0),
      totalViews: products.reduce((sum, p) => sum + Number(p.view_count || 0), 0),
    };

    return {
      summary,
      platformBreakdown: platformRes.rows,
      topProducts: products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        isPublished: p.is_published,
        releaseStatus: p.release_status,
        viewCount: Number(p.view_count || 0),
        downloadCount: Number(p.download_count || 0),
      })),
      recentEvents: eventsRes.rows.map((e) => ({
        id: Number(e.id),
        productId: e.product_id,
        productName: e.product_name || 'Unknown',
        eventType: e.event_type,
        platform: e.platform || 'Web',
        createdAt: e.created_at,
      })),
      recentActivity: logsRes.rows.map((l) => ({
        id: Number(l.id),
        actor: l.actor,
        action: l.action,
        entityType: l.entity_type,
        entityId: l.entity_id,
        summary: l.summary,
        createdAt: l.created_at,
      })),
      databaseStatus: status,
    };
  }

  const data = status.mode === 'local-dev-file' ? readLocalDb() : getInitialSeedData();
  const products = data.products;
  const platformMap = new Map();
  for (const ev of data.analyticsEvents) {
    if (ev.eventType === 'download') {
      const k = ev.platform || 'Web';
      platformMap.set(k, (platformMap.get(k) || 0) + 1);
    }
  }
  return {
    summary: {
      totalProducts: products.length,
      publishedProducts: products.filter((p) => p.isPublished).length,
      draftProducts: products.filter((p) => !p.isPublished).length,
      totalDownloads: products.reduce((sum, p) => sum + (p.downloadCount || 0), 0),
      totalViews: products.reduce((sum, p) => sum + (p.viewCount || 0), 0),
    },
    platformBreakdown: Array.from(platformMap.entries()).map(([platform, count]) => ({ platform, count })),
    topProducts: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      isPublished: p.isPublished,
      releaseStatus: p.releaseStatus,
      viewCount: p.viewCount || 0,
      downloadCount: p.downloadCount || 0,
    })),
    recentEvents: data.analyticsEvents.slice(0, 40),
    recentActivity: data.activityLogs.slice(0, 30),
    databaseStatus: status,
  };
}

export async function saveMediaAsset({ fileName, contentType, sizeBytes, dataBase64 }, actor) {
  const status = assertWritableBackend();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query(
      'INSERT INTO media_assets (file_name, content_type, size_bytes, data_base64) VALUES ($1,$2,$3,$4) RETURNING id, file_name, content_type, size_bytes',
      [fileName, contentType, sizeBytes, dataBase64]
    );
    const row = res.rows[0];
    await logAdminActivity(actor, 'upload_image', 'media', row.id, `Uploaded image "${fileName}"`);
    return {
      id: row.id,
      publicUrl: `/api/store?media=${row.id}`,
      fileName: row.file_name,
      contentType: row.content_type,
      sizeBytes: row.size_bytes,
    };
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    data.mediaAssets = data.mediaAssets || [];
    data.nextIds.media = data.nextIds.media || 1;
    const id = data.nextIds.media++;
    data.mediaAssets.push({
      id,
      fileName,
      contentType,
      sizeBytes,
      dataBase64,
      createdAt: new Date().toISOString(),
    });
    writeLocalDb(data);
    await logAdminActivity(actor, 'upload_image', 'media', id, `Uploaded image "${fileName}"`);
    return {
      id,
      publicUrl: `/api/store?media=${id}`,
      fileName,
      contentType,
      sizeBytes,
    };
  }
}

export async function getMediaAsset(id) {
  const mediaId = Number(id);
  if (!Number.isInteger(mediaId) || mediaId <= 0) return null;
  const status = getDatabaseStatus();
  const pool = getPgPool();

  if (pool) {
    await ensurePgSchemaAndSeed(pool);
    const res = await pool.query(
      'SELECT id, file_name, content_type, size_bytes, data_base64 FROM media_assets WHERE id = $1',
      [mediaId]
    );
    if (!res.rows[0]) return null;
    const row = res.rows[0];
    return {
      id: row.id,
      fileName: row.file_name,
      contentType: row.content_type,
      sizeBytes: row.size_bytes,
      buffer: Buffer.from(row.data_base64, 'base64'),
    };
  }

  if (status.mode === 'local-dev-file') {
    const data = readLocalDb();
    const item = (data.mediaAssets || []).find((m) => m.id === mediaId);
    if (!item) return null;
    return {
      id: item.id,
      fileName: item.fileName,
      contentType: item.contentType,
      sizeBytes: item.sizeBytes,
      buffer: Buffer.from(item.dataBase64, 'base64'),
    };
  }

  return null;
}
