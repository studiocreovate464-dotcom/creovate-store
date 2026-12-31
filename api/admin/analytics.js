import { requireAdmin } from '../_lib/auth.js';
import { getAdminAnalyticsData } from '../_lib/db.js';
import { handleApiError, json } from '../_lib/http.js';

export default async function handler(req, res) {
  try {
    requireAdmin(req);
    if ((req.method || 'GET').toUpperCase() !== 'GET') {
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const analytics = await getAdminAnalyticsData();
    return json(res, 200, { ok: true, ...analytics });
  } catch (err) {
    handleApiError(res, err);
  }
}
