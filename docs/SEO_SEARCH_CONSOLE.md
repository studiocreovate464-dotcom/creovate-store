# SEO & Google Search Console Guide — Creovate Store

## Built-in SEO Capabilities

1. **Per-route metadata (`src/components/SeoHead.jsx`):**
   - Unique `<title>` and `<meta name="description">` on Home, Games, Apps, Categories, Platforms, Library, Info pages, and every `/game/:slug` detail page.
   - Canonical `<link rel="canonical" href="https://creovate.in.net/...">`.
   - Open Graph (`og:title`, `og:description`, `og:url`, `og:image`, `og:type`) and Twitter Card (`summary_large_image`) tags.
   - `noindex,nofollow` automatically applied on `/admin` and `/404`.
2. **Structured Data (JSON-LD):**
   - `WebSite` + `SearchAction` on the homepage.
   - `VideoGame` / `SoftwareApplication` schema on product detail pages.
3. **Dynamic Sitemap & Robots (`api/sitemap.js`, `public/robots.txt`):**
   - `/sitemap.xml` is rewritten via `vercel.json` to `/api/sitemap`, dynamically listing all published products from PostgreSQL alongside core store routes.
   - `/robots.txt` allows crawling public routes and disallows `/admin` and `/api/`.

## Google Search Console Verification

1. Sign in to [Google Search Console](https://search.google.com/search-console) and add `https://creovate.in.net` as a property.
2. Choose **HTML tag** verification and copy the `content="..."` token.
3. Either:
   - Enter the token in **Admin Dashboard → Store Settings → Google Search Console Verification Token**, or
   - Set `VITE_GSC_VERIFICATION=<token>` in Vercel Environment Variables and redeploy.
4. Click **Verify** in Google Search Console, then submit `https://creovate.in.net/sitemap.xml` under **Sitemaps**.

*(Note: Search Console verification and sitemap submission notify Google of your pages; indexing and ranking depend on Google’s crawl and quality evaluation.)*
