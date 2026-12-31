import {
  checkLoginRateLimit,
  clearAdminSession,
  clearLoginRateLimit,
  getAdminSession,
  getAuthConfigStatus,
  issueAdminSession,
  recordFailedLoginAttempt,
  verifyAdminCredentials,
} from '../_lib/auth.js';
import { getDatabaseStatus, getPgPool, logAdminActivity } from '../_lib/db.js';
import { handleApiError, json, readJsonBody } from '../_lib/http.js';
import { getR2ConfigStatus } from '../_lib/r2.js';

export default async function handler(req, res) {
  try {
    const method = (req.method || 'GET').toUpperCase();
    const authStatus = getAuthConfigStatus();
    const dbStatus = getDatabaseStatus();
    const r2Status = getR2ConfigStatus();
    const services = { auth: authStatus, database: dbStatus, storage: r2Status };

    if (method === 'GET') {
      const session = getAdminSession(req);
      if (!session) {
        return json(res, 200, { ok: true, authenticated: false, services });
      }
      return json(res, 200, {
        ok: true,
        authenticated: true,
        user: session.sub,
        csrfToken: session.csrf,
        expiresAt: new Date(session.exp).toISOString(),
        services,
      });
    }

    if (method === 'POST') {
      if (!authStatus.configured) {
        return json(res, 503, {
          ok: false,
          error:
            'Admin authentication is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD_HASH (scrypt), and ADMIN_SESSION_SECRET (32+ chars).',
          missingEnv: authStatus.missingEnv,
          services,
        });
      }

      const body = await readJsonBody(req, 16 * 1024);
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!username || !password) {
        return json(res, 400, { ok: false, error: 'Username and password are required' });
      }

      const pool = getPgPool();
      const rateCheck = await checkLoginRateLimit(req, username, pool);
      if (!rateCheck.allowed) {
        res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
        return json(res, 429, {
          ok: false,
          error: `Too many failed login attempts. Try again in ${Math.ceil(rateCheck.retryAfterSec / 60)} minute(s).`,
          retryAfterSec: rateCheck.retryAfterSec,
        });
      }

      const valid = verifyAdminCredentials(username, password);
      if (!valid) {
        const failed = await recordFailedLoginAttempt(rateCheck.key, pool);
        return json(res, failed.blocked ? 429 : 401, {
          ok: false,
          error: failed.blocked
            ? 'Too many failed login attempts. Login temporarily locked for 15 minutes.'
            : 'Invalid username or password',
        });
      }

      await clearLoginRateLimit(rateCheck.key, pool);
      const sessionInfo = issueAdminSession(req, res, username);
      await logAdminActivity(username, 'admin_login', 'auth', username, 'Signed in to Admin Dashboard');

      return json(res, 200, {
        ok: true,
        authenticated: true,
        user: sessionInfo.username,
        ...sessionInfo,
        services,
      });
    }

    if (method === 'DELETE') {
      const session = getAdminSession(req);
      clearAdminSession(req, res);
      if (session) {
        await logAdminActivity(session.sub, 'admin_logout', 'auth', session.sub, 'Signed out of Admin Dashboard');
      }
      return json(res, 200, { ok: true, authenticated: false });
    }

    return json(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    handleApiError(res, err);
  }
}
