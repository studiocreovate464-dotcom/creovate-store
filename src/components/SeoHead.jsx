import { useEffect } from 'react';

const SITE_ORIGIN = (import.meta.env.VITE_SITE_URL || 'https://creovate.in.net').replace(/\/+$/, '');

function upsertMeta(attrName, attrValue, content) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

export default function SeoHead({
  title,
  description,
  path = '/',
  image = '/creovate-logo.png',
  type = 'website',
  noIndex = false,
  structuredData = null,
  gscVerification = '',
}) {
  useEffect(() => {
    const fullTitle = title || 'Creovate Store — Official Games & Apps by Creovate Studio';
    const desc =
      description ||
      'Creovate Store — Official game and application marketplace by Creovate Studio for Android, Windows, and Web.';
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;
    const imageUrl = image.startsWith('http') ? image : `${SITE_ORIGIN}${image.startsWith('/') ? image : `/${image}`}`;

    document.title = fullTitle;
    upsertCanonical(canonicalUrl);
    upsertMeta('name', 'description', desc);
    upsertMeta('name', 'robots', noIndex ? 'noindex,nofollow' : 'index,follow');

    const gscToken = gscVerification || import.meta.env.VITE_GSC_VERIFICATION || '';
    upsertMeta('name', 'google-site-verification', gscToken);

    upsertMeta('property', 'og:site_name', 'Creovate Store');
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', desc);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', imageUrl);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', desc);
    upsertMeta('name', 'twitter:image', imageUrl);

    const scriptId = 'creovate-jsonld';
    let scriptEl = document.getElementById(scriptId);
    if (structuredData) {
      if (!scriptEl) {
        scriptEl = document.createElement('script');
        scriptEl.id = scriptId;
        scriptEl.type = 'application/ld+json';
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(structuredData);
    } else if (scriptEl) {
      scriptEl.remove();
    }
  }, [title, description, path, image, type, noIndex, structuredData, gscVerification]);

  return null;
}
