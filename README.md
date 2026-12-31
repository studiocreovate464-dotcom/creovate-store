# Creovate Store

Official game and application marketplace by **Creovate Studio** (`https://creovate.in.net`), built for **Android**, **Windows**, and **Browser** experiences.

## Architecture Overview

- **Frontend:** React + Vite + React Router (`src/`)
- **Backend APIs:** Vercel Serverless Functions (`api/`)
- **Database:** PostgreSQL (`DATABASE_URL` — compatible with Neon Postgres, Vercel Postgres, or direct PostgreSQL; **does not use Supabase Auth**)
- **Object Storage:** Cloudflare R2 via S3-compatible presigned PUT and multipart uploads (`api/_lib/r2.js`)
- **Admin Authentication:** Server-side `scrypt` password hash verification, HMAC-SHA256 signed HTTP-only session cookies, CSRF double-submit token, and login rate limiting (`api/_lib/auth.js`)

## Local Development

```bash
npm install
cp .env.example .env.local
```

Generate a password hash for `ADMIN_PASSWORD_HASH`:

```bash
npm run admin:hash -- "YourStrongAdminPassword"
```

Generate a 64-character `ADMIN_SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run the Vite + local API dev server:

```bash
# Optional for local testing without PostgreSQL (never enabled on Vercel production):
# set CREOVATE_DEV_LOCAL_DB=1
npm run dev
```

## Production Deployment (Vercel)

1. Import `studiocreovate464-dotcom/creovate-store` into Vercel (`Framework Preset: Vite`, Build Command: `npm run build`, Output Directory: `dist`).
2. Attach your custom domain `creovate.in.net` in Vercel Project Settings (do not alter unrelated projects or DNS records).
3. Configure these **Environment Variables** in Vercel:

| Variable | Purpose |
| --- | --- |
| `ADMIN_USERNAME` | Admin login username |
| `ADMIN_PASSWORD_HASH` | `scrypt$salt$hash` generated via `npm run admin:hash` |
| `ADMIN_SESSION_SECRET` | Random 64+ hex char HMAC signing key |
| `DATABASE_URL` | PostgreSQL connection string (Neon / Vercel Postgres / PG) |
| `R2_ACCOUNT_ID` | Cloudflare Account ID |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 API Access Key ID |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 API Secret Access Key |
| `R2_BUCKET_NAME` | Target R2 bucket name |
| `R2_PUBLIC_URL` | Public bucket or custom CDN URL (e.g. `https://cdn.creovate.in.net`) |
| `VITE_SITE_URL` | `https://creovate.in.net` |
| `VITE_GSC_VERIFICATION` | Optional Google Search Console verification token |

## PostgreSQL Setup

Execute `db/schema.sql` and `db/seed.sql` on your PostgreSQL database (the backend also runs idempotent `CREATE TABLE IF NOT EXISTS` and initial seed checks automatically if the `products` table is empty):

```bash
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql
```

Initial seeded catalogue entries:
1. **The Abandoned Hospital** (`the-abandoned-hospital`) — Catalogue entry (builds disabled until uploaded).
2. **Wild Frontier** (`wild-frontier`) — Catalogue entry (builds disabled until uploaded).

## Cloudflare R2 CORS Setup

Allow `PUT` and `GET`/`HEAD` requests from `https://creovate.in.net` (and `http://localhost:5173` for local dev) in your R2 bucket CORS policy, exposing the `ETag` header so multipart uploads complete cleanly:

```json
[
  {
    "AllowedOrigins": ["https://creovate.in.net", "http://localhost:5173"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["Content-Type", "Content-Length"],
    "ExposeHeaders": ["ETag", "Content-Length"],
    "MaxAgeSeconds": 3600
  }
]
```

## Additional Documentation

- [Android Capacitor Native Wrapper Plan](docs/ANDROID_CAPACITOR_PLAN.md)
- [SEO & Google Search Console Guide](docs/SEO_SEARCH_CONSOLE.md)

## Testing

```bash
npm run test:api
npm run build
```
