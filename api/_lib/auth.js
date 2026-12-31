/**
 * Server-side admin authentication, HTTP-only signed session cookies,
 * CSRF verification, and login rate limiting.
 */

import crypto from 'crypto';
import {
  appendSetCookie,
  getClientIp,
  HttpError,
  parseCookies,
  serializeCookie,
} from './http.js';

export const SESSION_COOKIE_NAME = 'creovate_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_BLOCK_MS = 15 * 60 * 1000; // 15 minutes

// In-memory rate limit fallback when PostgreSQL is not configured
const memoryRateLimits = new Map();

export function getAuthConfigStatus() {
  const required = ['ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH', 'ADMIN_SESSION_SECRET'];
  const missing = required.filter((k) => !process.env[k] || !process.env[k].trim());
  const hashVal = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  const validHashFormat = /^scrypt\$[a-f0-9]+\$[a-f0-9]+$/i.test(hashVal);
  const secretVal = (process.env.ADMIN_SESSION_SECRET || '').trim();
  const strongSecret = secretVal.length >= 32;

  return {
    configured: missing.length === 0 && validHashFormat && strongSecret,
    missingEnv: missing,
    validHashFormat: missing.includes('ADMIN_PASSWORD_HASH') ? false : validHashFormat,
    strongSecret: missing.includes('ADMIN_SESSION_SECRET') ? false : strongSecret,
  };
}

export function hashPasswordScrypt(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password, storedHash) {
  const parts = String(storedHash || '').trim().split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(payloadObj, secret) {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string' || !secret) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isSecureRequest(req) {
  const proto = req.headers?.['x-forwarded-proto'];
  if (proto === 'https') return true;
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

export function issueAdminSession(req, res, username) {
  const secret = (process.env.ADMIN_SESSION_SECRET || '').trim();
  const now = Date.now();
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const payload = {
    sub: username,
    iat: now,
    exp: now + SESSION_TTL_SECONDS * 1000,
    csrf: csrfToken,
  };
  const token = signToken(payload, secret);
  appendSetCookie(
    res,
    serializeCookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: isSecureRequest(req),
      maxAge: SESSION_TTL_SECONDS,
      path: '/',
    })
  );
  return { username, csrfToken, expiresAt: new Date(payload.exp).toISOString() };
}

export function clearAdminSession(req, res) {
  appendSetCookie(
    res,
    serializeCookie(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'Lax',
      secure: isSecureRequest(req),
      maxAge: 0,
      path: '/',
    })
  );
}

export function getAdminSession(req) {
  const authStatus = getAuthConfigStatus();
  if (!authStatus.configured) return null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifyToken(token, process.env.ADMIN_SESSION_SECRET.trim());
}

export function requireAdmin(req, { requireCsrf = true } = {}) {
  const authStatus = getAuthConfigStatus();
  if (!authStatus.configured) {
    throw new HttpError(
      503,
      'Admin authentication is not configured on the server.',
      { missingEnv: authStatus.missingEnv }
    );
  }

  const session = getAdminSession(req);
  if (!session) {
    throw new HttpError(401, 'Unauthorized. Please sign in to the admin portal.');
  }

  const method = (req.method || 'GET').toUpperCase();
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  if (requireCsrf && isMutation) {
    const headerCsrf = req.headers?.['x-csrf-token'];
    if (!headerCsrf || !timingSafeEqualStr(headerCsrf, session.csrf)) {
      throw new HttpError(403, 'Invalid or missing CSRF token');
    }
  }

  return session;
}

export function verifyAdminCredentials(username, password) {
  const expectedUser = (process.env.ADMIN_USERNAME || '').trim();
  const storedHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  if (!expectedUser || !storedHash) return false;
  const userMatch = timingSafeEqualStr(String(username || '').trim(), expectedUser);
  const passMatch = verifyPasswordScrypt(password, storedHash);
  return userMatch && passMatch;
}

export async function checkLoginRateLimit(req, username, pool = null) {
  const ip = getClientIp(req);
  const key = `${ip}::${String(username || '').toLowerCase().slice(0, 64)}`;
  const now = Date.now();

  if (pool) {
    const { rows } = await pool.query(
      'SELECT attempts, first_attempt_at, blocked_until FROM login_rate_limits WHERE rate_key = $1',
      [key]
    );
    if (rows[0]) {
      const row = rows[0];
      if (row.blocked_until && new Date(row.blocked_until).getTime() > now) {
        const retryAfterSec = Math.ceil((new Date(row.blocked_until).getTime() - now) / 1000);
        return { allowed: false, retryAfterSec, key };
      }
    }
    return { allowed: true, key };
  }

  const entry = memoryRateLimits.get(key);
  if (entry && entry.blockedUntil && entry.blockedUntil > now) {
    const retryAfterSec = Math.ceil((entry.blockedUntil - now) / 1000);
    return { allowed: false, retryAfterSec, key };
  }
  return { allowed: true, key };
}

export async function recordFailedLoginAttempt(key, pool = null) {
  const now = Date.now();

  if (pool) {
    const { rows } = await pool.query(
      'SELECT attempts, first_attempt_at FROM login_rate_limits WHERE rate_key = $1',
      [key]
    );
    let attempts = 1;
    let firstAttempt = new Date(now);

    if (rows[0]) {
      const prevFirst = new Date(rows[0].first_attempt_at).getTime();
      if (now - prevFirst <= RATE_LIMIT_WINDOW_MS) {
        attempts = Number(rows[0].attempts) + 1;
        firstAttempt = new Date(prevFirst);
      }
    }

    const blockedUntil =
      attempts >= RATE_LIMIT_MAX_ATTEMPTS ? new Date(now + RATE_LIMIT_BLOCK_MS) : null;

    await pool.query(
      `INSERT INTO login_rate_limits (rate_key, attempts, first_attempt_at, blocked_until)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (rate_key)
       DO UPDATE SET attempts = $2, first_attempt_at = $3, blocked_until = $4`,
      [key, attempts, firstAttempt, blockedUntil]
    );
    return { attempts, blocked: Boolean(blockedUntil) };
  }

  const prev = memoryRateLimits.get(key);
  let attempts = 1;
  let firstAttempt = now;
  if (prev && now - prev.firstAttempt <= RATE_LIMIT_WINDOW_MS) {
    attempts = prev.attempts + 1;
    firstAttempt = prev.firstAttempt;
  }
  const blockedUntil =
    attempts >= RATE_LIMIT_MAX_ATTEMPTS ? now + RATE_LIMIT_BLOCK_MS : null;
  memoryRateLimits.set(key, { attempts, firstAttempt, blockedUntil });
  return { attempts, blocked: Boolean(blockedUntil) };
}

export async function clearLoginRateLimit(key, pool = null) {
  if (pool) {
    await pool.query('DELETE FROM login_rate_limits WHERE rate_key = $1', [key]);
    return;
  }
  memoryRateLimits.delete(key);
}
