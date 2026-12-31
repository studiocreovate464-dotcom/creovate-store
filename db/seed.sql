-- Initial Catalogue Seed for Creovate Store
-- Note: Both initial products are catalogue entries with NO active downloadable builds.

INSERT INTO store_settings (
  id,
  store_name,
  brand_logo_url,
  store_description,
  hero_title,
  hero_subtitle,
  contact_email,
  support_url,
  website_url
)
VALUES (
  1,
  'Creovate Store',
  '/creovate-logo.webp',
  'Official game and application marketplace by Creovate Studio for Android, Windows, and Browser experiences.',
  'Original worlds crafted by Creovate Studio.',
  'Explore upcoming releases, verified Android & Windows packages, and browser experiences in one trusted storefront.',
  'support@creovate.in.net',
  'https://creovate.in.net/contact',
  'https://creovate.in.net'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (
  slug,
  name,
  product_type,
  category,
  genre,
  developer,
  short_description,
  full_description,
  platforms,
  icon_url,
  banner_url,
  screenshots,
  version,
  file_size,
  release_date,
  min_requirements,
  rec_requirements,
  changelog,
  is_published,
  is_featured,
  is_trending,
  release_status
)
VALUES
(
  'the-abandoned-hospital',
  'The Abandoned Hospital',
  'game',
  'Horror',
  'First-person horror escape',
  'Creovate Studio',
  'Escape an abandoned hospital while uncovering its hidden story.',
  'Escape an abandoned hospital while uncovering its hidden story. Navigate dark corridors, inspect scattered medical records, solve environmental puzzles, and survive the silence of a forgotten ward. Built for both Windows desktop and Android mobile devices.',
  '["Windows", "Android"]'::jsonb,
  '/assets/abandoned-hospital-icon.png',
  '/assets/hospital-banner.svg',
  '[]'::jsonb,
  'TBA',
  'TBA',
  'Coming Soon',
  '{"os":"Windows 10 (64-bit) / Android 10+","processor":"Intel Core i3 or Snapdragon 680","memory":"4 GB RAM","graphics":"DirectX 11 / Adreno 610","storage":"2 GB available space"}'::jsonb,
  '{"os":"Windows 11 (64-bit) / Android 12+","processor":"Intel Core i5 or Snapdragon 778G","memory":"8 GB RAM","graphics":"GTX 1050 Ti / Adreno 642L","storage":"4 GB SSD space"}'::jsonb,
  '[]'::jsonb,
  TRUE,
  TRUE,
  TRUE,
  'coming_soon'
),
(
  'wild-frontier',
  'Wild Frontier',
  'game',
  'Survival',
  '3D survival/adventure',
  'Creovate Studio',
  'Explore a wilderness environment in an immersive survival experience.',
  'Explore a wilderness environment in an immersive survival experience. Gather natural resources, adapt to shifting weather, craft essential tools, and chart uncharted terrain across valleys and ridges in a grounded 3D world.',
  '["Windows", "Android"]'::jsonb,
  '/assets/wild-frontier-icon.svg',
  '/assets/wild-frontier-banner.svg',
  '[]'::jsonb,
  'TBA',
  'TBA',
  'Coming Soon',
  '{"os":"Windows 10 (64-bit) / Android 10+","processor":"Intel Core i3 or equivalent ARM64","memory":"4 GB RAM","graphics":"OpenGL 3.3 / Vulkan 1.1","storage":"2.5 GB available space"}'::jsonb,
  '{"os":"Windows 11 (64-bit) / Android 12+","processor":"Intel Core i5 / Ryzen 5 or Snapdragon 8-series","memory":"8 GB RAM","graphics":"GTX 1650 or equivalent","storage":"5 GB SSD space"}'::jsonb,
  '[]'::jsonb,
  TRUE,
  FALSE,
  TRUE,
  'coming_soon'
)
ON CONFLICT (slug) DO NOTHING;

UPDATE store_settings
SET featured_product_id = (SELECT id FROM products WHERE slug = 'the-abandoned-hospital' LIMIT 1)
WHERE id = 1 AND featured_product_id IS NULL;
