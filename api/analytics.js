import { recordAnalyticsEvent } from './_lib/db.js';
import { getClientIp, handleApiError, json, readJsonBody } from './_lib/http.js';

// Lightweight per-IP rate limit to prevent analytics flooding
const eventBuckets = new Map();

function allowAnalyticsEvent(ip) {
  const now = Date.now();
  const bucket = eventBuckets.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60_000;
  }
  bucket.count += 1;
  eventBuckets.set(ip, bucket);
  return bucket.count <= 60;
}

export default async function handler(req, res) {
  try {
    if ((req.method || 'POST').toUpperCase() !== 'POST') {
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const ip = getClientIp(req);
    if (!allowAnalyticsEvent(ip)) {
      return json(res, 429, { ok: false, error: 'Too many requests' });
    }

    const body = await readJsonBody(req, 16 * 1024);
    const productId = Number(body.productId);
    const buildId = body.buildId ? Number(body.buildId) : null;
    const eventType = body.eventType === 'download' ? 'download' : body.eventType === 'view' ? 'view' : null;
    const platform = typeof body.platform === 'string' ? body.platform.slice(0, 32) : '';

    if (!Number.isInteger(productId) || productId <= 0 || !eventType) {
      return json(res, 400, { ok: false, error: 'Valid productId and eventType (view|download) required' });
    }

    const result = await recordAnalyticsEvent({
      productId,
      buildId,
      eventType,
      platform,
      userAgent: req.headers?.['user-agent'] || '',
    });

    return json(res, 200, { ok: true, ...result });
  } catch (err) {
    handleApiError(res, err);
  }
}
