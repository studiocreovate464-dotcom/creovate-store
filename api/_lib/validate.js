/**
 * Strict input, URL, and upload validation helpers.
 */

export const VALID_CATEGORIES = [
  'Horror',
  'Survival',
  'Adventure',
  'Simulation',
  'Racing',
  'Action',
  'Puzzle',
  'Casual',
  'Tools and Applications',
];

export const VALID_PLATFORMS = ['Android', 'Windows', 'Browser'];
export const VALID_RELEASE_TYPES = ['r2_direct', 'mediafire', 'browser_game'];
export const VALID_PRODUCT_TYPES = ['game', 'app'];
export const VALID_RELEASE_STATUSES = ['coming_soon', 'available', 'maintenance'];

export function sanitizeText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isPrivateOrLocalHostname(hostname) {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

/**
 * Validates external URLs (artwork URLs, browser games, or general HTTPS links).
 * Optionally allows local relative asset paths like "/assets/...".
 */
export function validateSafeUrl(rawUrl, { allowRelative = false, requireHttps = false } = {}) {
  const trimmed = sanitizeText(rawUrl, 1200);
  if (!trimmed) {
    return { valid: false, error: 'URL is required' };
  }

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    if (/^\/[a-zA-Z0-9._\-\/]+$/.test(trimmed) || /^\/api\/store\?media=\d+$/.test(trimmed)) {
      return { valid: true, url: trimmed };
    }
    return { valid: false, error: 'Relative path contains invalid characters' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }

  if (parsed.protocol !== 'https:' && (requireHttps || parsed.protocol !== 'http:')) {
    return { valid: false, error: requireHttps ? 'URL must use https://' : 'URL must use http:// or https://' };
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { valid: false, error: 'Local or private network URLs are not permitted' };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Validates MediaFire share or direct file URLs and rejects folders/unsupported links.
 */
export function validateMediaFireUrl(rawUrl) {
  const base = validateSafeUrl(rawUrl, { allowRelative: false, requireHttps: true });
  if (!base.valid) {
    return { valid: false, error: `MediaFire URL invalid: ${base.error}` };
  }

  const parsed = new URL(base.url);
  const host = parsed.hostname.toLowerCase();
  const isMediaFireHost =
    host === 'mediafire.com' ||
    host === 'www.mediafire.com' ||
    /^download\d*\.mediafire\.com$/.test(host);

  if (!isMediaFireHost) {
    return {
      valid: false,
      error: 'Unsupported host. MediaFire releases must use a valid mediafire.com URL.',
    };
  }

  const path = parsed.pathname.toLowerCase();
  if (path.startsWith('/folder/')) {
    return {
      valid: false,
      error: 'MediaFire folder links are unsupported. Provide a direct MediaFire file share URL (/file/...).',
    };
  }

  const isFileShare = /^\/file\/[a-z0-9]+\/[^/]+/i.test(parsed.pathname) || /^\/file_premium\//i.test(parsed.pathname) || /^download\d*\.mediafire\.com$/.test(host);
  if (!isFileShare) {
    return {
      valid: false,
      error: 'Unsupported MediaFire link format. Expected https://www.mediafire.com/file/<id>/<filename>/file',
    };
  }

  return {
    valid: true,
    url: parsed.toString(),
    isDirectDownloadDomain: /^download\d*\.mediafire\.com$/.test(host),
  };
}

export const ARTWORK_ALLOWED_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

export const BUILD_ALLOWED_TYPES = {
  apk: {
    extensions: ['.apk'],
    mimes: ['application/vnd.android.package-archive', 'application/octet-stream', 'application/zip'],
    platform: 'Android',
    maxBytes: 2 * 1024 * 1024 * 1024, // 2 GB via R2 multipart
  },
  exe: {
    extensions: ['.exe'],
    mimes: ['application/vnd.microsoft.portable-executable', 'application/x-msdownload', 'application/octet-stream'],
    platform: 'Windows',
    maxBytes: 5 * 1024 * 1024 * 1024, // 5 GB via R2 multipart
  },
  zip: {
    extensions: ['.zip'],
    mimes: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
    platform: 'Windows',
    maxBytes: 5 * 1024 * 1024 * 1024,
  },
};

export const MAX_ARTWORK_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateUploadRequest({ category, fileName, contentType, sizeBytes, fileFormat }) {
  const cleanName = sanitizeText(fileName, 180).replace(/[^a-zA-Z0-9._\-]/g, '_');
  if (!cleanName) {
    return { valid: false, error: 'File name is required' };
  }
  const bytes = Number(sizeBytes);
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return { valid: false, error: 'File size must be a positive number' };
  }

  if (category === 'artwork') {
    if (bytes > MAX_ARTWORK_BYTES) {
      return { valid: false, error: 'Artwork file exceeds 10 MB limit' };
    }
    const ext = ARTWORK_ALLOWED_TYPES[contentType];
    if (!ext) {
      return { valid: false, error: 'Unsupported artwork type. Allowed: PNG, JPG, WebP, SVG' };
    }
    return { valid: true, cleanName, ext, contentType, sizeBytes: bytes };
  }

  if (category === 'build') {
    const fmt = String(fileFormat || '').toLowerCase();
    const rule = BUILD_ALLOWED_TYPES[fmt];
    if (!rule) {
      return { valid: false, error: 'Unsupported build format. Allowed: apk, exe, zip' };
    }
    const lowerName = cleanName.toLowerCase();
    if (!rule.extensions.some((e) => lowerName.endsWith(e))) {
      return { valid: false, error: `Filename must end with ${rule.extensions.join(', ')}` };
    }
    if (bytes > rule.maxBytes) {
      return { valid: false, error: `Build file exceeds maximum size limit for ${fmt.toUpperCase()}` };
    }
    if (contentType && !rule.mimes.includes(contentType)) {
      return { valid: false, error: `Unexpected MIME type "${contentType}" for .${fmt} build` };
    }
    return {
      valid: true,
      cleanName,
      ext: fmt,
      contentType: contentType || rule.mimes[0],
      sizeBytes: bytes,
      platform: rule.platform,
    };
  }

  return { valid: false, error: 'Invalid upload category' };
}

export function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return 'TBA';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = num;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}
