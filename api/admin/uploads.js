import { requireAdmin } from '../_lib/auth.js';
import { logAdminActivity } from '../_lib/db.js';
import { handleApiError, HttpError, json, readJsonBody } from '../_lib/http.js';
import {
  abortMultipartUpload,
  buildStorageKey,
  completeMultipartUpload,
  createMultipartPartUrl,
  createPresignedPut,
  getR2ConfigStatus,
  initiateMultipartUpload,
  verifyUploadedObject,
} from '../_lib/r2.js';
import { sanitizeText, validateUploadRequest } from '../_lib/validate.js';

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req);
    const method = (req.method || 'POST').toUpperCase();

    if (method === 'GET') {
      return json(res, 200, { ok: true, r2: getR2ConfigStatus() });
    }

    if (method !== 'POST') {
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const r2 = getR2ConfigStatus();
    if (!r2.configured) {
      return json(res, 503, {
        ok: false,
        error: 'Cloudflare R2 storage is not configured on the server.',
        missingEnv: r2.missingEnv,
      });
    }

    const body = await readJsonBody(req);
    const action = sanitizeText(body.action, 40) || 'presign_put';

    if (action === 'presign_put') {
      const check = validateUploadRequest({
        category: body.category,
        fileName: body.fileName,
        contentType: body.contentType,
        sizeBytes: body.sizeBytes,
        fileFormat: body.fileFormat,
      });
      if (!check.valid) throw new HttpError(400, check.error);

      const prefix =
        body.category === 'artwork'
          ? `artwork/${sanitizeText(body.slot || 'general', 40)}`
          : `builds/${check.platform.toLowerCase()}`;
      const key = buildStorageKey(prefix, check.cleanName);
      const signed = await createPresignedPut({
        key,
        contentType: check.contentType,
        contentLength: check.sizeBytes,
      });

      await logAdminActivity(session.sub, 'presign_upload', 'storage', key, `Generated R2 upload URL for ${check.cleanName}`);
      return json(res, 200, { ok: true, mode: 'single_put', ...signed });
    }

    if (action === 'multipart_init') {
      const check = validateUploadRequest({
        category: body.category || 'build',
        fileName: body.fileName,
        contentType: body.contentType,
        sizeBytes: body.sizeBytes,
        fileFormat: body.fileFormat,
      });
      if (!check.valid) throw new HttpError(400, check.error);

      const prefix = `builds/${check.platform.toLowerCase()}`;
      const key = buildStorageKey(prefix, check.cleanName);
      const init = await initiateMultipartUpload({ key, contentType: check.contentType });

      await logAdminActivity(
        session.sub,
        'multipart_init',
        'storage',
        key,
        `Initiated R2 multipart upload for ${check.cleanName}`
      );
      return json(res, 200, { ok: true, mode: 'multipart', ...init });
    }

    if (action === 'multipart_part') {
      const key = sanitizeText(body.storageKey, 300);
      const uploadId = sanitizeText(body.uploadId, 300);
      const partNumber = Number(body.partNumber);
      if (!key || !uploadId || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
        throw new HttpError(400, 'Valid storageKey, uploadId, and partNumber (1-10000) are required');
      }
      const signed = await createMultipartPartUrl({ key, uploadId, partNumber });
      return json(res, 200, { ok: true, ...signed });
    }

    if (action === 'multipart_complete') {
      const key = sanitizeText(body.storageKey, 300);
      const uploadId = sanitizeText(body.uploadId, 300);
      const parts = Array.isArray(body.parts) ? body.parts : [];
      if (!key || !uploadId || parts.length === 0) {
        throw new HttpError(400, 'storageKey, uploadId, and completed parts are required');
      }
      const completed = await completeMultipartUpload({ key, uploadId, parts });
      const head = await verifyUploadedObject(key);
      await logAdminActivity(session.sub, 'multipart_complete', 'storage', key, `Completed R2 upload ${key}`);
      return json(res, 200, { ok: true, ...completed, verified: head });
    }

    if (action === 'multipart_abort') {
      const key = sanitizeText(body.storageKey, 300);
      const uploadId = sanitizeText(body.uploadId, 300);
      if (!key || !uploadId) throw new HttpError(400, 'storageKey and uploadId are required');
      await abortMultipartUpload({ key, uploadId });
      return json(res, 200, { ok: true, aborted: true });
    }

    throw new HttpError(400, 'Unknown upload action');
  } catch (err) {
    handleApiError(res, err);
  }
}
