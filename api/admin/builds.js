import { requireAdmin } from '../_lib/auth.js';
import { createBuild, deleteBuild, updateBuild } from '../_lib/db.js';
import { getQueryParam, handleApiError, HttpError, json, readJsonBody } from '../_lib/http.js';
import {
  formatBytes,
  sanitizeText,
  VALID_PLATFORMS,
  VALID_RELEASE_TYPES,
  validateMediaFireUrl,
  validateSafeUrl,
} from '../_lib/validate.js';

function validateBuildInput(body) {
  const productId = Number(body.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    throw new HttpError(400, 'Valid productId is required');
  }

  const platform = VALID_PLATFORMS.includes(body.platform) ? body.platform : null;
  if (!platform) {
    throw new HttpError(400, `Invalid platform. Allowed: ${VALID_PLATFORMS.join(', ')}`);
  }

  const releaseType = VALID_RELEASE_TYPES.includes(body.releaseType) ? body.releaseType : null;
  if (!releaseType) {
    throw new HttpError(400, `Invalid releaseType. Allowed: ${VALID_RELEASE_TYPES.join(', ')}`);
  }

  const version = sanitizeText(body.version, 40);
  if (!version) {
    throw new HttpError(400, 'Build version is required (e.g. 1.0.0)');
  }

  let downloadUrl = '';
  let fileFormat = sanitizeText(body.fileFormat, 16).toLowerCase();
  const storageKey = sanitizeText(body.storageKey, 300);

  if (releaseType === 'mediafire') {
    const mf = validateMediaFireUrl(body.downloadUrl);
    if (!mf.valid) {
      throw new HttpError(400, mf.error);
    }
    downloadUrl = mf.url;
    if (!fileFormat) {
      fileFormat = platform === 'Android' ? 'apk' : 'zip';
    }
  } else if (releaseType === 'browser_game') {
    if (platform !== 'Browser') {
      throw new HttpError(400, 'Browser game URLs must use the Browser platform');
    }
    const safe = validateSafeUrl(body.downloadUrl, { allowRelative: false, requireHttps: true });
    if (!safe.valid) {
      throw new HttpError(400, `Browser game URL invalid: ${safe.error}`);
    }
    downloadUrl = safe.url;
    fileFormat = 'web';
  } else if (releaseType === 'r2_direct') {
    if (!['apk', 'exe', 'zip'].includes(fileFormat)) {
      throw new HttpError(400, 'Direct R2 build format must be apk, exe, or zip');
    }
    if (platform === 'Android' && fileFormat !== 'apk') {
      throw new HttpError(400, 'Android direct builds must be .apk files');
    }
    if (platform === 'Windows' && !['exe', 'zip'].includes(fileFormat)) {
      throw new HttpError(400, 'Windows direct builds must be .exe or .zip files');
    }
    if (storageKey && !body.downloadUrl) {
      downloadUrl = '';
    } else {
      const safe = validateSafeUrl(body.downloadUrl, { allowRelative: true, requireHttps: true });
      if (!safe.valid) {
        throw new HttpError(400, `Build download URL invalid: ${safe.error}`);
      }
      downloadUrl = safe.url;
    }
  }

  const fileSizeBytes = body.fileSizeBytes ? Number(body.fileSizeBytes) : null;
  const fileSize =
    sanitizeText(body.fileSize, 40) ||
    (fileSizeBytes ? formatBytes(fileSizeBytes) : releaseType === 'browser_game' ? 'Web App' : 'TBA');

  return {
    productId,
    platform,
    releaseType,
    fileFormat,
    version,
    fileSize,
    fileSizeBytes: Number.isFinite(fileSizeBytes) && fileSizeBytes > 0 ? fileSizeBytes : null,
    fileName: sanitizeText(body.fileName, 180),
    downloadUrl,
    storageKey,
    checksumSha256: sanitizeText(body.checksumSha256, 128),
    releaseNotes: sanitizeText(body.releaseNotes, 2000),
    isEnabled: body.isEnabled !== false,
  };
}

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req);
    const method = (req.method || 'POST').toUpperCase();

    if (method === 'POST') {
      const body = await readJsonBody(req);
      const validated = validateBuildInput(body);
      const created = await createBuild(validated, session.sub);
      return json(res, 201, { ok: true, build: created });
    }

    if (method === 'PUT') {
      const body = await readJsonBody(req);
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Valid build id is required');
      }
      const updates = {};
      if (body.isEnabled !== undefined) updates.isEnabled = Boolean(body.isEnabled);
      if (body.version !== undefined) updates.version = sanitizeText(body.version, 40);
      if (body.fileSize !== undefined) updates.fileSize = sanitizeText(body.fileSize, 40);
      if (body.releaseNotes !== undefined) updates.releaseNotes = sanitizeText(body.releaseNotes, 2000);
      if (body.downloadUrl !== undefined) {
        const safe =
          body.releaseType === 'mediafire'
            ? validateMediaFireUrl(body.downloadUrl)
            : validateSafeUrl(body.downloadUrl, { allowRelative: false, requireHttps: true });
        if (!safe.valid) throw new HttpError(400, safe.error);
        updates.downloadUrl = safe.url;
      }

      const updated = await updateBuild(id, updates, session.sub);
      return json(res, 200, { ok: true, build: updated });
    }

    if (method === 'DELETE') {
      const id = Number(getQueryParam(req, 'id'));
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Valid build id query param is required');
      }
      const result = await deleteBuild(id, session.sub);
      return json(res, 200, { ok: true, ...result });
    }

    return json(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    handleApiError(res, err);
  }
}
