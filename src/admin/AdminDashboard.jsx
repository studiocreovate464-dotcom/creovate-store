import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  BarChart3,
  Settings as SettingsIcon,
  LogOut,
  Plus,
  Edit3,
  Trash2,
  HardDriveUpload,
  Eye,
  EyeOff,
  Star,
  AlertTriangle,
  CheckCircle2,
  Lock,
  ExternalLink,
  Upload,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo.jsx';
import SeoHead from '../components/SeoHead.jsx';
import ProductEditorModal from './ProductEditorModal.jsx';
import BuildManagerModal from './BuildManagerModal.jsx';
import { adminApi } from '../utils/api.js';

export default function AdminDashboard({ onStoreUpdated }) {
  const [authState, setAuthState] = useState({
    loading: true,
    authenticated: false,
    user: '',
    csrfToken: '',
    services: null,
  });
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState('overview');
  const [products, setProducts] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [settingsForm, setSettingsForm] = useState(null);
  const [dashError, setDashError] = useState('');
  const [dashNotice, setDashNotice] = useState('');

  const [editingProduct, setEditingProduct] = useState(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [buildProductId, setBuildProductId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const buildProduct = products.find((p) => p.id === buildProductId) || null;

  const loadSession = useCallback(async () => {
    try {
      const res = await adminApi.getSession();
      setAuthState({
        loading: false,
        authenticated: Boolean(res.authenticated),
        user: res.user || '',
        csrfToken: res.csrfToken || '',
        services: res.services || null,
      });
    } catch {
      setAuthState((prev) => ({ ...prev, loading: false, authenticated: false }));
    }
  }, []);

  const loadDashboardData = useCallback(async (token) => {
    try {
      const [prodRes, analyticsRes, settingsRes] = await Promise.all([
        adminApi.getProducts(token),
        adminApi.getAnalytics(token),
        adminApi.getSettings(token),
      ]);
      setProducts(prodRes.products || []);
      setAnalytics(analyticsRes);
      setSettingsForm(settingsRes.settings);
    } catch (err) {
      setDashError(err.message || 'Failed to load admin data');
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (authState.authenticated && authState.csrfToken) {
      loadDashboardData(authState.csrfToken);
    }
  }, [authState.authenticated, authState.csrfToken, loadDashboardData]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await adminApi.login(loginForm.username, loginForm.password);
      setLoginForm({ username: '', password: '' });
      setAuthState({
        loading: false,
        authenticated: true,
        user: res.user || res.username || '',
        csrfToken: res.csrfToken,
        services: res.services || null,
      });
    } catch (err) {
      setLoginError(err.message || 'Sign-in failed');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await adminApi.logout(authState.csrfToken).catch(() => {});
    setAuthState((prev) => ({ ...prev, authenticated: false, user: '', csrfToken: '' }));
  }

  async function handleQuickToggle(prod, field) {
    setDashError('');
    setDashNotice('');
    try {
      await adminApi.updateProduct(authState.csrfToken, {
        ...prod,
        [field]: !prod[field],
      });
      await loadDashboardData(authState.csrfToken);
      if (onStoreUpdated) onStoreUpdated();
    } catch (err) {
      setDashError(err.message);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDashError('');
    try {
      await adminApi.deleteProduct(authState.csrfToken, deleteTarget.id);
      setDeleteTarget(null);
      setDashNotice(`Deleted "${deleteTarget.name}".`);
      await loadDashboardData(authState.csrfToken);
      if (onStoreUpdated) onStoreUpdated();
    } catch (err) {
      setDashError(err.message);
      setDeleteTarget(null);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setDashError('');
    setDashNotice('');
    try {
      const res = await adminApi.updateSettings(authState.csrfToken, settingsForm);
      setSettingsForm(res.settings);
      setDashNotice('Store settings updated.');
      if (onStoreUpdated) onStoreUpdated();
    } catch (err) {
      setDashError(err.message || 'Failed to update settings');
    }
  }

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDashError('');
    try {
      const uploaded = await adminApi.uploadImage(authState.csrfToken, {
        file,
        slot: 'brand',
        r2Configured,
      });
      setSettingsForm((prev) => ({ ...prev, brandLogoUrl: uploaded.publicUrl }));
      setDashNotice('Brand logo uploaded. Click "Save Store Settings" to apply.');
    } catch (err) {
      setDashError(err.message);
    }
  }

  const services = authState.services;
  const r2Configured = Boolean(services?.storage?.configured);
  const dbMode = services?.database?.mode || 'unconfigured';

  if (authState.loading) {
    return (
      <div className="admin-login-shell">
        <SeoHead title="Admin Portal — Creovate Store" path="/admin" noIndex />
        <div className="admin-login-card">Loading admin session...</div>
      </div>
    );
  }

  if (!authState.authenticated) {
    const authConfigured = services?.auth?.configured;
    return (
      <div className="admin-login-shell">
        <SeoHead title="Admin Sign In — Creovate Store" path="/admin" noIndex />
        <div className="admin-login-card">
          <div className="admin-login-brand">
            <BrandLogo size={52} />
            <div>
              <h1>Creovate Store Admin</h1>
              <p>Secure Studio Management Portal</p>
            </div>
          </div>

          {services && !authConfigured && (
            <div className="notice-banner notice-info">
              <AlertTriangle size={18} />
              <div>
                <strong>Server Authentication Not Configured</strong>
                <p>
                  Configure <code>ADMIN_USERNAME</code>, <code>ADMIN_PASSWORD_HASH</code> (generated via <code>npm run admin:hash</code>), and <code>ADMIN_SESSION_SECRET</code> in environment variables.
                </p>
              </div>
            </div>
          )}

          {loginError && (
            <div className="notice-banner notice-error">
              <Lock size={18} />
              <div><strong>Authentication Failed</strong><p>{loginError}</p></div>
            </div>
          )}

          <form onSubmit={handleLogin} className="admin-login-form">
            <label className="form-field">
              <span>Admin Username</span>
              <input
                type="text"
                required
                autoComplete="username"
                value={loginForm.username}
                onChange={(e) => setLoginForm((p) => ({ ...p, username: e.target.value }))}
              />
            </label>
            <label className="form-field">
              <span>Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={loginForm.password}
                onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
              />
            </label>
            <button type="submit" className="btn btn-primary btn-full" disabled={loggingIn}>
              {loggingIn ? 'Verifying...' : 'Sign In to Admin Dashboard'}
            </button>
          </form>

          <div className="admin-login-foot">
            <Link to="/">← Return to Public Storefront</Link>
          </div>
        </div>
      </div>
    );
  }

  const summary = analytics?.summary || {
    totalProducts: products.length,
    publishedProducts: products.filter((p) => p.isPublished).length,
    draftProducts: products.filter((p) => !p.isPublished).length,
    totalDownloads: 0,
    totalViews: 0,
  };

  return (
    <div className="admin-shell">
      <SeoHead title="Admin Dashboard — Creovate Store" path="/admin" noIndex />

      <aside className="admin-sidebar">
        <div className="admin-side-brand">
          <BrandLogo src={settingsForm?.brandLogoUrl} size={36} />
          <div>
            <strong>Creovate Admin</strong>
            <span>Signed in as {authState.user}</span>
          </div>
        </div>

        <nav className="admin-nav">
          <button type="button" className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>
            <LayoutDashboard size={17} /> Overview
          </button>
          <button type="button" className={tab === 'products' ? 'active' : ''} onClick={() => setTab('products')}>
            <Package size={17} /> Products &amp; Builds
          </button>
          <button type="button" className={tab === 'analytics' ? 'active' : ''} onClick={() => setTab('analytics')}>
            <BarChart3 size={17} /> Analytics
          </button>
          <button type="button" className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>
            <SettingsIcon size={17} /> Store Settings
          </button>
        </nav>

        <div className="admin-side-footer">
          <Link to="/" className="btn btn-secondary btn-sm btn-full">
            <ExternalLink size={14} /> View Storefront
          </Link>
          <button type="button" className="btn btn-danger btn-sm btn-full" onClick={handleLogout}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {dbMode !== 'postgresql' && (
          <div className="notice-banner notice-info">
            <AlertTriangle size={18} />
            <div>
              <strong>
                {dbMode === 'local-dev-file'
                  ? 'Running with Local Development File Storage'
                  : 'PostgreSQL Database Not Configured'}
              </strong>
              <p>
                {dbMode === 'local-dev-file'
                  ? 'Changes are persisted locally in .local-data/ for testing. Set DATABASE_URL in Vercel for production PostgreSQL.'
                  : 'Missing DATABASE_URL. Public storefront displays read-only catalogue entries; admin edits require DATABASE_URL.'}
              </p>
            </div>
          </div>
        )}

        {dashError && (
          <div className="notice-banner notice-error">
            <AlertTriangle size={18} />
            <div><strong>Action Error</strong><p>{dashError}</p></div>
          </div>
        )}

        {dashNotice && (
          <div className="notice-banner notice-success">
            <CheckCircle2 size={18} />
            <div><strong>Updated</strong><p>{dashNotice}</p></div>
          </div>
        )}

        {tab === 'overview' && (
          <section>
            <div className="admin-page-head">
              <h1>Dashboard Overview</h1>
              <button type="button" className="btn btn-primary" onClick={() => setCreatingProduct(true)}>
                <Plus size={16} /> Add Game / App
              </button>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card"><span>Total Products</span><strong>{summary.totalProducts}</strong></div>
              <div className="kpi-card"><span>Published</span><strong>{summary.publishedProducts}</strong></div>
              <div className="kpi-card"><span>Drafts</span><strong>{summary.draftProducts}</strong></div>
              <div className="kpi-card"><span>Total Downloads</span><strong>{summary.totalDownloads}</strong></div>
              <div className="kpi-card"><span>Product Views</span><strong>{summary.totalViews}</strong></div>
            </div>

            <div className="admin-two-col">
              <div className="detail-panel">
                <h2>Service Configuration Status</h2>
                <ul className="status-checklist">
                  <li>
                    <strong>PostgreSQL Database</strong>
                    <span className={`mini-status ${dbMode === 'postgresql' ? 'live' : 'soon'}`}>
                      {dbMode === 'postgresql' ? 'Connected' : dbMode === 'local-dev-file' ? 'Local Dev Mode' : 'Needs DATABASE_URL'}
                    </span>
                  </li>
                  <li>
                    <strong>Cloudflare R2 Storage</strong>
                    <span className={`mini-status ${r2Configured ? 'live' : 'soon'}`}>
                      {r2Configured ? 'Configured' : `Missing ${services?.storage?.missingEnv?.join(', ') || 'R2_*'}`}
                    </span>
                  </li>
                  <li>
                    <strong>Admin Auth &amp; Cookies</strong>
                    <span className={`mini-status ${services?.auth?.configured ? 'live' : 'soon'}`}>
                      {services?.auth?.configured ? 'Active (scrypt + HMAC)' : 'Incomplete'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="detail-panel">
                <h2>Recent Admin Activity</h2>
                {analytics?.recentActivity?.length ? (
                  <ul className="activity-feed">
                    {analytics.recentActivity.slice(0, 8).map((log) => (
                      <li key={log.id}>
                        <strong>{log.summary}</strong>
                        <span>{log.actor} · {new Date(log.createdAt).toLocaleString()}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted-copy">No admin activity recorded yet.</p>
                )}
              </div>
            </div>
          </section>
        )}

        {tab === 'products' && (
          <section>
            <div className="admin-page-head">
              <h1>Product &amp; Build Management</h1>
              <button type="button" className="btn btn-primary" onClick={() => setCreatingProduct(true)}>
                <Plus size={16} /> Add New Product
              </button>
            </div>

            <div className="table-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Platforms</th>
                    <th>Builds</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>{p.name}</strong>
                        <div className="muted-sub">/{p.slug} · v{p.version}</div>
                      </td>
                      <td>{p.category}</td>
                      <td>{(p.platforms || []).join(', ')}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setBuildProductId(p.id)}
                        >
                          <HardDriveUpload size={14} /> {(p.builds || []).length} Builds
                        </button>
                      </td>
                      <td>
                        <div className="status-toggles">
                          <button
                            type="button"
                            className={`mini-toggle ${p.isPublished ? 'on' : ''}`}
                            onClick={() => handleQuickToggle(p, 'isPublished')}
                            title="Toggle Publish"
                          >
                            {p.isPublished ? <Eye size={13} /> : <EyeOff size={13} />}
                            {p.isPublished ? 'Published' : 'Draft'}
                          </button>
                          <button
                            type="button"
                            className={`mini-toggle ${p.isFeatured ? 'on' : ''}`}
                            onClick={() => handleQuickToggle(p, 'isFeatured')}
                            title="Toggle Featured"
                          >
                            <Star size={13} /> {p.isFeatured ? 'Featured' : 'Standard'}
                          </button>
                        </div>
                      </td>
                      <td>
                        <div className="action-btn-group">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingProduct(p)}
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeleteTarget(p)}
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'analytics' && (
          <section>
            <div className="admin-page-head">
              <h1>Store Analytics</h1>
            </div>

            <div className="admin-two-col">
              <div className="detail-panel">
                <h2>Downloads by Platform</h2>
                {analytics?.platformBreakdown?.length ? (
                  <ul className="status-checklist">
                    {analytics.platformBreakdown.map((row) => (
                      <li key={row.platform}>
                        <strong>{row.platform}</strong>
                        <span className="count-pill">{row.count}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted-copy">No download events recorded yet.</p>
                )}
              </div>

              <div className="detail-panel">
                <h2>Product Performance</h2>
                <table className="data-table">
                  <thead>
                    <tr><th>Title</th><th>Views</th><th>Downloads</th></tr>
                  </thead>
                  <tbody>
                    {(analytics?.topProducts || []).map((tp) => (
                      <tr key={tp.id}>
                        <td>{tp.name}</td>
                        <td>{tp.viewCount}</td>
                        <td>{tp.downloadCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="detail-panel" style={{ marginTop: 20 }}>
              <h2>Recent View &amp; Download Events</h2>
              {analytics?.recentEvents?.length ? (
                <table className="data-table">
                  <thead>
                    <tr><th>Event</th><th>Product</th><th>Platform</th><th>Timestamp</th></tr>
                  </thead>
                  <tbody>
                    {analytics.recentEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td><span className="badge-light">{ev.eventType}</span></td>
                        <td>{ev.productName}</td>
                        <td>{ev.platform || 'Web'}</td>
                        <td>{new Date(ev.createdAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted-copy">No telemetry events recorded yet.</p>
              )}
            </div>
          </section>
        )}

        {tab === 'settings' && settingsForm && (
          <section>
            <div className="admin-page-head">
              <h1>Store Settings &amp; Branding</h1>
            </div>

            <form onSubmit={handleSaveSettings} className="detail-panel settings-form">
              <div className="form-grid-2">
                <label className="form-field">
                  <span>Store Name</span>
                  <input
                    type="text"
                    required
                    value={settingsForm.storeName}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, storeName: e.target.value }))}
                  />
                </label>
                <label className="form-field">
                  <span>Homepage Featured Product</span>
                  <select
                    value={settingsForm.featuredProductId || ''}
                    onChange={(e) =>
                      setSettingsForm((s) => ({
                        ...s,
                        featuredProductId: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                  >
                    <option value="">Auto (First Featured)</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-section-box">
                <strong>Brand Logo</strong>
                <div className="artwork-preview-row">
                  <BrandLogo src={settingsForm.brandLogoUrl} size={56} />
                  <input
                    type="text"
                    style={{ flex: 1 }}
                    value={settingsForm.brandLogoUrl}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, brandLogoUrl: e.target.value }))}
                  />
                  <label className="btn btn-secondary btn-sm upload-btn-label">
                    <Upload size={14} /> Upload Logo
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={handleLogoUpload} />
                  </label>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setSettingsForm((s) => ({ ...s, brandLogoUrl: '/creovate-logo.webp' }))}
                  >
                    Reset Official
                  </button>
                </div>
              </div>

              <label className="form-field">
                <span>Store Description (SEO &amp; Footer)</span>
                <textarea
                  rows={3}
                  value={settingsForm.storeDescription}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, storeDescription: e.target.value }))}
                />
              </label>

              <div className="form-grid-2">
                <label className="form-field">
                  <span>Hero Fallback Title</span>
                  <input
                    type="text"
                    value={settingsForm.heroTitle}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, heroTitle: e.target.value }))}
                  />
                </label>
                <label className="form-field">
                  <span>Contact Email</span>
                  <input
                    type="email"
                    value={settingsForm.contactEmail}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, contactEmail: e.target.value }))}
                  />
                </label>
                <label className="form-field">
                  <span>Official Domain</span>
                  <input
                    type="url"
                    value={settingsForm.websiteUrl}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, websiteUrl: e.target.value }))}
                  />
                </label>
                <label className="form-field">
                  <span>Google Search Console Verification Token</span>
                  <input
                    type="text"
                    value={settingsForm.gscVerification || ''}
                    onChange={(e) => setSettingsForm((s) => ({ ...s, gscVerification: e.target.value }))}
                    placeholder="Optional verification meta content"
                  />
                </label>
              </div>

              <button type="submit" className="btn btn-primary">Save Store Settings</button>
            </form>
          </section>
        )}
      </main>

      {(creatingProduct || editingProduct) && (
        <ProductEditorModal
          product={editingProduct}
          csrfToken={authState.csrfToken}
          r2Configured={r2Configured}
          onClose={() => {
            setCreatingProduct(false);
            setEditingProduct(null);
          }}
          onSaved={(savedProd) => {
            const wasNew = creatingProduct;
            setCreatingProduct(false);
            setEditingProduct(null);
            loadDashboardData(authState.csrfToken);
            if (onStoreUpdated) onStoreUpdated();
            if (wasNew && savedProd?.id) {
              setBuildProductId(savedProd.id);
            }
          }}
        />
      )}

      {buildProduct && (
        <BuildManagerModal
          product={buildProduct}
          csrfToken={authState.csrfToken}
          r2Configured={r2Configured}
          onClose={() => setBuildProductId(null)}
          onChanged={() => {
            loadDashboardData(authState.csrfToken);
            if (onStoreUpdated) onStoreUpdated();
          }}
        />
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h2>Confirm Deletion</h2>
              <button type="button" className="icon-btn" onClick={() => setDeleteTarget(null)}>×</button>
            </div>
            <div className="modal-body">
              <p>
                Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> and all attached release builds? This action cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmDelete}>Delete Product</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
