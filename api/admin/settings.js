import { getAuthConfigStatus, requireAdmin } from '../_lib/auth.js';
import { getDatabaseStatus, getPublicStoreData, updateStoreSettings } from '../_lib/db.js';
import { handleApiError, HttpError, json, readJsonBody } from '../_lib/http.js';
import { getR2ConfigStatus } from '../_lib/r2.js';
import { sanitizeText, validateSafeUrl } from '../_lib/validate.js';

export default async function handler(req, res) {
  try {
    const session = requireAdmin(req);
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'GET') {
      const data = await getPublicStoreData();
      return json(res, 200, {
        ok: true,
        settings: data.settings,
        services: {
          database: getDatabaseStatus(),
          storage: getR2ConfigStatus(),
          auth: getAuthConfigStatus(),
        },
      });
    }

    if (method === 'PUT') {
      const body = await readJsonBody(req);
      const storeName = sanitizeText(body.storeName, 80) || 'Creovate Store';
      const storeDescription = sanitizeText(body.storeDescription, 600);
      const heroTitle = sanitizeText(body.heroTitle, 140);
      const heroSubtitle = sanitizeText(body.heroSubtitle, 320);
      const contactEmail = sanitizeText(body.contactEmail, 140);
      const gscVerification = sanitizeText(body.gscVerification, 140);

      let brandLogoUrl = '/creovate-logo.webp';
      if (body.brandLogoUrl) {
        const logoCheck = validateSafeUrl(body.brandLogoUrl, { allowRelative: true });
        if (!logoCheck.valid) throw new HttpError(400, `Brand logo URL invalid: ${logoCheck.error}`);
        brandLogoUrl = logoCheck.url;
      }

      let supportUrl = 'https://creovate.in.net/contact';
      if (body.supportUrl) {
        const supCheck = validateSafeUrl(body.supportUrl, { allowRelative: true });
        if (!supCheck.valid) throw new HttpError(400, `Support URL invalid: ${supCheck.error}`);
        supportUrl = supCheck.url;
      }

      let websiteUrl = 'https://creovate.in.net';
      if (body.websiteUrl) {
        const webCheck = validateSafeUrl(body.websiteUrl, { allowRelative: false, requireHttps: true });
        if (!webCheck.valid) throw new HttpError(400, `Website URL invalid: ${webCheck.error}`);
        websiteUrl = webCheck.url;
      }

      const featuredProductId = body.featuredProductId ? Number(body.featuredProductId) : null;

      const updated = await updateStoreSettings(
        {
          storeName,
          brandLogoUrl,
          storeDescription,
          featuredProductId: Number.isInteger(featuredProductId) && featuredProductId > 0 ? featuredProductId : null,
          heroTitle,
          heroSubtitle,
          contactEmail,
          supportUrl,
          websiteUrl,
          gscVerification,
        },
        session.sub
      );

      return json(res, 200, { ok: true, settings: updated });
    }

    return json(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    handleApiError(res, err);
  }
}
