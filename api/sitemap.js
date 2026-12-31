import { getPublicStoreData } from './_lib/db.js';

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default async function handler(req, res) {
  const baseUrl = (process.env.VITE_SITE_URL || 'https://creovate.in.net').replace(/\/+$/, '');
  const staticPaths = [
    '/',
    '/games',
    '/apps',
    '/categories',
    '/library',
    '/about',
    '/contact',
    '/privacy',
    '/privacy-policy',
    '/terms',
  ];

  let products = [];
  try {
    const data = await getPublicStoreData();
    products = data.products || [];
  } catch {
    products = [];
  }

  const urls = [
    ...staticPaths.map((p) => ({
      loc: `${baseUrl}${p}`,
      lastmod: new Date().toISOString().split('T')[0],
      changefreq: p === '/' ? 'daily' : 'weekly',
      priority: p === '/' ? '1.0' : '0.8',
    })),
    ...products.map((prod) => ({
      loc: `${baseUrl}/game/${encodeURIComponent(prod.slug)}`,
      lastmod: (prod.updatedAt || new Date().toISOString()).slice(0, 10),
      changefreq: 'weekly',
      priority: '0.9',
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.end(xml);
}
