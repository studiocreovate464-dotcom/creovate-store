-- Creovate Store PostgreSQL Schema
-- Compatible with Neon Postgres, Vercel Postgres, and standard PostgreSQL 14+

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'Creovate Store',
  brand_logo_url TEXT NOT NULL DEFAULT '/creovate-logo.webp',
  store_description TEXT NOT NULL DEFAULT 'Official game and application marketplace by Creovate Studio for Android, Windows, and Web.',
  featured_product_id INTEGER,
  hero_title TEXT NOT NULL DEFAULT 'Original worlds. Built for Android, Windows & Web.',
  hero_subtitle TEXT NOT NULL DEFAULT 'Explore official releases, upcoming titles, and developer-verified builds from Creovate Studio.',
  contact_email TEXT NOT NULL DEFAULT 'support@creovate.in.net',
  support_url TEXT NOT NULL DEFAULT 'https://creovate.in.net/contact',
  website_url TEXT NOT NULL DEFAULT 'https://creovate.in.net',
  gsc_verification TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  product_type TEXT NOT NULL DEFAULT 'game' CHECK (product_type IN ('game', 'app')),
  category TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT '',
  developer TEXT NOT NULL DEFAULT 'Creovate Studio',
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
  icon_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  version TEXT NOT NULL DEFAULT 'TBA',
  file_size TEXT NOT NULL DEFAULT 'TBA',
  release_date TEXT NOT NULL DEFAULT 'TBA',
  min_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  rec_requirements JSONB NOT NULL DEFAULT '{}'::jsonb,
  changelog JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating_average NUMERIC(3, 2),
  rating_count INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  release_status TEXT NOT NULL DEFAULT 'coming_soon' CHECK (release_status IN ('coming_soon', 'available', 'maintenance')),
  view_count INTEGER NOT NULL DEFAULT 0,
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_published ON products (is_published);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);
CREATE INDEX IF NOT EXISTS idx_products_type ON products (product_type);

CREATE TABLE IF NOT EXISTS product_builds (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('Android', 'Windows', 'Browser')),
  release_type TEXT NOT NULL CHECK (release_type IN ('r2_direct', 'mediafire', 'browser_game')),
  file_format TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL,
  file_size TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT,
  file_name TEXT NOT NULL DEFAULT '',
  download_url TEXT NOT NULL,
  storage_key TEXT NOT NULL DEFAULT '',
  checksum_sha256 TEXT NOT NULL DEFAULT '',
  release_notes TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_builds_product_id ON product_builds (product_id);

CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  build_id INTEGER REFERENCES product_builds(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'download')),
  platform TEXT NOT NULL DEFAULT '',
  user_agent_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at ON analytics_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_product_id ON analytics_events (product_id);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created_at ON admin_activity_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS login_rate_limits (
  rate_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  first_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  blocked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS media_assets (
  id SERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
