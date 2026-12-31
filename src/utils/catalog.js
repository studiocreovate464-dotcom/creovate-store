export const CATEGORIES = [
  { name: 'Horror', slug: 'horror', description: 'Atmospheric survival horror & mystery escapes' },
  { name: 'Survival', slug: 'survival', description: 'Resource gathering, crafting & endurance' },
  { name: 'Adventure', slug: 'adventure', description: 'Story-driven exploration & quests' },
  { name: 'Simulation', slug: 'simulation', description: 'Realistic systems, management & sandboxes' },
  { name: 'Racing', slug: 'racing', description: 'High-speed tracks & vehicle challenges' },
  { name: 'Action', slug: 'action', description: 'Fast-paced combat & reflex gameplay' },
  { name: 'Puzzle', slug: 'puzzle', description: 'Logic challenges & spatial problem solving' },
  { name: 'Casual', slug: 'casual', description: 'Accessible sessions for quick play' },
  { name: 'Tools and Applications', slug: 'tools-and-applications', description: 'Utilities, productivity & studio apps' },
];

export const PLATFORMS = [
  {
    name: 'Android',
    slug: 'android',
    label: 'Android APK',
    description: 'Signed Android packages with guided system installer flow.',
  },
  {
    name: 'Windows',
    slug: 'windows',
    label: 'Windows PC',
    description: 'Desktop installers (.exe) and portable archives (.zip).',
  },
  {
    name: 'Browser',
    slug: 'browser',
    label: 'Browser Games',
    description: 'Instant web experiences playable directly in modern browsers.',
  },
];

export function categorySlugToName(slug) {
  const found = CATEGORIES.find((c) => c.slug === String(slug || '').toLowerCase());
  return found ? found.name : null;
}

export function categoryNameToSlug(name) {
  const found = CATEGORIES.find((c) => c.name.toLowerCase() === String(name || '').toLowerCase());
  return found ? found.slug : 'all';
}

export function getActiveBuilds(product) {
  if (!product || !Array.isArray(product.builds)) return [];
  return product.builds.filter((b) => b.isEnabled !== false && Boolean(b.downloadUrl));
}

export function hasAvailableBuild(product) {
  return getActiveBuilds(product).length > 0;
}

export function getPrimaryBuild(product) {
  const builds = getActiveBuilds(product);
  if (builds.length === 0) return null;
  // Prefer Windows or Android direct/external build first, then Browser
  return (
    builds.find((b) => b.platform === 'Android') ||
    builds.find((b) => b.platform === 'Windows') ||
    builds[0]
  );
}

export function formatReleaseLabel(product) {
  const active = getActiveBuilds(product);
  if (active.length === 0) return 'Coming Soon';
  if (product.releaseStatus === 'maintenance') return 'Maintenance';
  if (active.every((b) => b.platform === 'Browser')) return 'Play in Browser';
  return 'Free Download';
}

// Device-local Library & Saved Bookmarks (personal device state only, never store database)
const LIBRARY_KEY = 'creovate_device_library_v1';

export function readDeviceLibrary() {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return { savedSlugs: [], downloads: [] };
    const parsed = JSON.parse(raw);
    return {
      savedSlugs: Array.isArray(parsed.savedSlugs) ? parsed.savedSlugs : [],
      downloads: Array.isArray(parsed.downloads) ? parsed.downloads : [],
    };
  } catch {
    return { savedSlugs: [], downloads: [] };
  }
}

export function toggleSavedProduct(slug) {
  const lib = readDeviceLibrary();
  const exists = lib.savedSlugs.includes(slug);
  lib.savedSlugs = exists ? lib.savedSlugs.filter((s) => s !== slug) : [slug, ...lib.savedSlugs];
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
  } catch {
    // ignore storage quota errors
  }
  return lib;
}

export function recordDeviceDownload(entry) {
  const lib = readDeviceLibrary();
  const next = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    slug: entry.slug,
    name: entry.name,
    platform: entry.platform,
    version: entry.version,
    releaseType: entry.releaseType,
    fileName: entry.fileName || '',
    downloadedAt: new Date().toISOString(),
  };
  lib.downloads = [next, ...lib.downloads].slice(0, 50);
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
  } catch {
    // ignore
  }
  return lib;
}
