import { getMediaAsset, getPublicStoreData } from './_lib/db.js';
import { getQueryParam, handleApiError, json } from './_lib/http.js';
import { createPresignedGet, getR2ConfigStatus } from './_lib/r2.js';

export default async function handler(req, res) {
  try {
    if ((req.method || 'GET').toUpperCase() !== 'GET') {
      return json(res, 405, { ok: false, error: 'Method not allowed' });
    }

    const downloadBuildId = getQueryParam(req, 'download');
    if (downloadBuildId) {
      const data = await getPublicStoreData();
      let targetBuild = null;
      for (const p of data.products) {
        const match = (p.builds || []).find((b) => String(b.id) === String(downloadBuildId));
        if (match) {
          targetBuild = match;
          break;
        }
      }
      if (!targetBuild) {
        return json(res, 404, { ok: false, error: 'Build not found' });
      }
      if (targetBuild.releaseType === 'r2_direct' && targetBuild.storageKey && getR2ConfigStatus().configured) {
        const signedGet = await createPresignedGet({
          key: targetBuild.storageKey,
          fileName: targetBuild.fileName,
        });
        res.statusCode = 302;
        res.setHeader('Location', signedGet);
        res.end();
        return;
      }
      res.statusCode = 302;
      res.setHeader('Location', targetBuild.downloadUrl);
      res.end();
      return;
    }

    const mediaId = getQueryParam(req, 'media');
    if (mediaId) {
      const asset = await getMediaAsset(mediaId);
      if (!asset) {
        return json(res, 404, { ok: false, error: 'Image not found' });
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', asset.contentType || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(asset.buffer);
      return;
    }

    const data = await getPublicStoreData();
    const slug = getQueryParam(req, 'slug');

    if (slug) {
      const product = data.products.find((p) => p.slug === slug);
      if (!product) {
        return json(res, 404, { ok: false, error: 'Product not found' });
      }
      return json(res, 200, {
        ok: true,
        settings: data.settings,
        product,
        databaseStatus: data.databaseStatus,
      });
    }

    return json(res, 200, {
      ok: true,
      settings: data.settings,
      products: data.products,
      databaseStatus: data.databaseStatus,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
