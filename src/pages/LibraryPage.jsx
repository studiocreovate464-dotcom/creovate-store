import React from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Download, Smartphone, Monitor, ShieldCheck } from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import SeoHead from '../components/SeoHead.jsx';

export default function LibraryPage({ products = [], library = { savedSlugs: [], downloads: [] }, settings }) {
  const savedProducts = products.filter((p) => library.savedSlugs.includes(p.slug));

  return (
    <>
      <SeoHead
        title={`Downloads & Library — ${settings?.storeName || 'Creovate Store'}`}
        description="View your saved Creovate Store titles, download history, and Android/Windows installation instructions."
        path="/library"
        gscVerification={settings?.gscVerification}
      />

      <div className="page-container">
        <div className="page-banner-head">
          <h1>Downloads &amp; Library</h1>
          <p>Saved titles on this device and recent download activity.</p>
        </div>

        <section className="store-section">
          <div className="section-header">
            <div>
              <h2><Bookmark size={18} className="section-icon" /> Saved Titles</h2>
              <p>Bookmarked games and applications for quick access</p>
            </div>
          </div>

          {savedProducts.length > 0 ? (
            <div className="product-grid">
              {savedProducts.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          ) : (
            <div className="empty-state-card">
              <Bookmark size={28} />
              <h3>No saved titles yet</h3>
              <p>Open any game or app page and click “Save to Library” to bookmark it here.</p>
              <Link to="/games" className="btn btn-primary">Browse Games</Link>
            </div>
          )}
        </section>

        <section className="store-section">
          <div className="section-header">
            <div>
              <h2><Download size={18} className="section-icon" /> Device Download History</h2>
              <p>Packages initiated from this browser</p>
            </div>
          </div>

          {library.downloads.length > 0 ? (
            <div className="table-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Platform</th>
                    <th>Version</th>
                    <th>Source</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {library.downloads.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link to={`/game/${item.slug}`} className="table-link">{item.name}</Link>
                      </td>
                      <td>{item.platform}</td>
                      <td>v{item.version}</td>
                      <td>{item.releaseType === 'mediafire' ? 'MediaFire' : item.releaseType === 'browser_game' ? 'Browser' : 'Direct Package'}</td>
                      <td>{new Date(item.downloadedAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="detail-panel">
              <p className="muted-copy">No downloads recorded on this device yet.</p>
            </div>
          )}
        </section>

        <section className="store-section">
          <div className="guides-two-col">
            <div className="detail-panel">
              <h3><Smartphone size={18} /> Android APK Installation Guide</h3>
              <ol className="guide-list">
                <li>Tap <strong>Install / Download Android</strong> on an available game page.</li>
                <li>Wait for the `.apk` download to finish in your device notifications.</li>
                <li>Tap the `.apk` file to launch Android’s system package installer.</li>
                <li>Approve “Install unknown apps” for your browser if Android asks, then confirm installation.</li>
              </ol>
            </div>

            <div className="detail-panel">
              <h3><Monitor size={18} /> Windows Installation Guide</h3>
              <ol className="guide-list">
                <li>Select a verified `.exe` installer or `.zip` archive on the product page.</li>
                <li>Wait for the download to complete; Creovate Store never auto-runs binaries.</li>
                <li>For `.zip` builds, extract the folder first; for `.exe`, review Windows security prompts and launch manually.</li>
                <li><ShieldCheck size={14} className="inline-icon" /> Compare SHA-256 checksums when provided on the release card.</li>
              </ol>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
