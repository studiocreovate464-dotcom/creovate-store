import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';

const API_ROUTES = {
  '/api/health': './api/health.js',
  '/api/store': './api/store.js',
  '/api/analytics': './api/analytics.js',
  '/api/sitemap': './api/sitemap.js',
  '/sitemap.xml': './api/sitemap.js',
  '/api/admin/auth': './api/admin/auth.js',
  '/api/admin/products': './api/admin/products.js',
  '/api/admin/builds': './api/admin/builds.js',
  '/api/admin/uploads': './api/admin/uploads.js',
  '/api/admin/settings': './api/admin/settings.js',
  '/api/admin/analytics': './api/admin/analytics.js',
};

function attachApiMiddleware(middlewares, rootDir) {
  middlewares.use(async (req, res, next) => {
    const pathname = (req.url || '/').split('?')[0];
    const relHandler = API_ROUTES[pathname];
    if (!relHandler) return next();

    try {
      const fullPath = path.resolve(rootDir, relHandler);
      if (!fs.existsSync(fullPath)) return next();
      const mod = await import(`${pathToFileURL(fullPath).href}?t=${Date.now()}`);
      await mod.default(req, res);
    } catch (err) {
      console.error('Local API dev bridge error:', err);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: 'Local dev API error' }));
    }
  });
}

function creovateApiDevPlugin() {
  return {
    name: 'creovate-api-dev-bridge',
    configureServer(server) {
      attachApiMiddleware(server.middlewares, process.cwd());
    },
    configurePreviewServer(server) {
      attachApiMiddleware(server.middlewares, process.cwd());
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined) {
      process.env[k] = v;
    }
  }

  return {
    plugins: [react(), creovateApiDevPlugin()],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
