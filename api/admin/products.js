import { requireAdmin } from '../_lib/auth.js';
import {
  createProduct,
  deleteProduct,
  getAdminProductsData,
  updateProduct,
} from '../_lib/db.js';
import { getQueryParam, handleApiError, HttpError, json, readJsonBody } from '../_lib/http.js';
import {
  sanitizeText,
  slugify,
  VALID_CATEGORIES,
  VALID_PLATFORMS,
  VALID_PRODUCT_TYPES,
  VALID_RELEASE_STATUSES,
  validateSafeUrl,
} from '../_lib/validate.js';

function validateProductInput(body) {
  const name = sanitizeText(body.name, 120);
  if (!name || name.length < 2) {
    throw new HttpError(400, 'Product name must be at least 2 characters');
  }

  const slug = slugify(body.slug || name);
  if (!slug) {
    throw new HttpError(400, 'A valid URL slug is required');
  }

  const productType = VALID_PRODUCT_TYPES.includes(body.productType) ? body.productType : 'game';
  const category = VALID_CATEGORIES.includes(body.category)
    ? body.category
    : null;
  if (!category) {
    throw new HttpError(400, `Invalid category. Must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }

  const genre = sanitizeText(body.genre, 120) || category;
  const developer = sanitizeText(body.developer, 120) || 'Creovate Studio';
  const shortDescription = sanitizeText(body.shortDescription, 280);
  const fullDescription = sanitizeText(body.fullDescription, 6000) || shortDescription;
  if (!shortDescription) {
    throw new HttpError(400, 'Short description is required');
  }

  const platforms = Array.isArray(body.platforms)
    ? [...new Set(body.platforms.filter((p) => VALID_PLATFORMS.includes(p)))]
    : [];

  let iconUrl = '';
  if (body.iconUrl) {
    const check = validateSafeUrl(body.iconUrl, { allowRelative: true });
    if (!check.valid) throw new HttpError(400, `Icon URL invalid: ${check.error}`);
    iconUrl = check.url;
  }

  let bannerUrl = '';
  if (body.bannerUrl) {
    const check = validateSafeUrl(body.bannerUrl, { allowRelative: true });
    if (!check.valid) throw new HttpError(400, `Banner URL invalid: ${check.error}`);
    bannerUrl = check.url;
  }

  const screenshots = [];
  if (Array.isArray(body.screenshots)) {
    for (const item of body.screenshots.slice(0, 12)) {
      const urlRaw = typeof item === 'string' ? item : item?.url;
      if (!urlRaw) continue;
      const check = validateSafeUrl(urlRaw, { allowRelative: true });
      if (!check.valid) throw new HttpError(400, `Screenshot URL invalid: ${check.error}`);
      screenshots.push({
        url: check.url,
        caption: sanitizeText(typeof item === 'object' ? item.caption : '', 160),
      });
    }
  }

  const sanitizeReqs = (obj) => {
    if (!obj || typeof obj !== 'object') return {};
    return {
      os: sanitizeText(obj.os, 140),
      processor: sanitizeText(obj.processor, 140),
      memory: sanitizeText(obj.memory, 80),
      graphics: sanitizeText(obj.graphics, 140),
      storage: sanitizeText(obj.storage, 80),
    };
  };

  const changelog = Array.isArray(body.changelog)
    ? body.changelog.slice(0, 25).map((entry) => ({
        version: sanitizeText(entry?.version, 40),
        date: sanitizeText(entry?.date, 40),
        notes: sanitizeText(entry?.notes, 1000),
      })).filter((e) => e.version || e.notes)
    : [];

  const releaseStatus = VALID_RELEASE_STATUSES.includes(body.releaseStatus)
    ? body.releaseStatus
    : 'coming_soon';

  return {
    slug,
    name,
    productType,
    category,
    genre,
    developer,
    shortDescription,
    fullDescription,
    platforms,
    iconUrl,
    bannerUrl,
    screenshots,
    version: sanitizeText(body.version, 40) || 'TBA',
    fileSize: sanitizeText(body.fileSize, 40) || 'TBA',
    releaseDate: sanitizeText(body.releaseDate, 40) || 'Coming Soon',
    minRequirements: sanitizeReqs(body.minRequirements),
    recRequirements: sanitizeReqs(body.recRequirements),
    changelog,
    isPublished: Boolean(body.isPublished),
    isFeatured: Boolean(body.isFeatured),
    isTrending: Boolean(body.isTrending),
    releaseStatus,
  };
}

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req);
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'GET') {
      const data = await getAdminProductsData();
      return json(res, 200, { ok: true, ...data });
    }

    if (method === 'POST') {
      const body = await readJsonBody(req);
      const validated = validateProductInput(body);
      const created = await createProduct(validated, session.sub);
      return json(res, 201, { ok: true, product: created });
    }

    if (method === 'PUT') {
      const body = await readJsonBody(req);
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Valid product id is required');
      }
      const validated = validateProductInput(body);
      const updated = await updateProduct(id, validated, session.sub);
      return json(res, 200, { ok: true, product: updated });
    }

    if (method === 'DELETE') {
      const id = Number(getQueryParam(req, 'id'));
      if (!Number.isInteger(id) || id <= 0) {
        throw new HttpError(400, 'Valid product id query param is required');
      }
      const result = await deleteProduct(id, session.sub);
      return json(res, 200, { ok: true, ...result });
    }

    return json(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    handleApiError(res, err);
  }
}
