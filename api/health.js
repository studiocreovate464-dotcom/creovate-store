import { getAuthConfigStatus } from './_lib/auth.js';
import { getDatabaseStatus } from './_lib/db.js';
import { handleApiError, json } from './_lib/http.js';
import { getR2ConfigStatus } from './_lib/r2.js';

export default async function handler(req, res) {
  try {
    if ((req.method || 'GET').toUpperCase() !== 'GET') {
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const db = getDatabaseStatus();
    const r2 = getR2ConfigStatus();
    const auth = getAuthConfigStatus();

    return json(res, 200, {
      ok: true,
      service: 'creovate-store',
      domain: 'https://creovate.in.net',
      services: {
        database: db,
        storage: r2,
        auth,
      },
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
