import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Cpu,
  Download,
  ExternalLink,
  Globe,
  HardDrive,
  Info,
  Monitor,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { ProductBanner, ProductIcon } from '../components/ProductArtwork.jsx';
import { PlatformPills } from '../components/ProductCard.jsx';
import DownloadModal from '../components/DownloadModal.jsx';
import SeoHead from '../components/SeoHead.jsx';
import { fetchProductBySlug, recordAnalytics } from '../utils/api.js';
import { getActiveBuilds, readDeviceLibrary, toggleSavedProduct } from '../utils/catalog.js';

export default function ProductDetailPage({ products = [], settings, onLibraryChange }) {
  const { slug } = useParams();
  const [fetchedProduct, setFetchedProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedBuild, setSelectedBuild] = useState(null);
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const [savedSlugs, setSavedSlugs] = useState(() => readDeviceLibrary().savedSlugs);

  const cachedProduct = useMemo(
    () => products.find((p) => p.slug === slug) || null,
    [products, slug]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchProductBySlug(slug)
      .then((data) => {
        if (!cancelled && data?.product) {
          setFetchedProduct(data.product);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const product = fetchedProduct || cachedProduct;

  useEffect(() => {
    if (product?.id) {
      recordAnalytics({ productId: product.id, eventType: 'view' });
    }
  }, [product?.id]);

  if (!product && loading) {
    return (
      <div className="page-container">
        <div className="detail-skeleton" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="page-container">
        <SeoHead title="Product Not Found — Creovate Store" path={`/game/${slug}`} noIndex />
        <div className="empty-state-card">
          <h1>Listing not found</h1>
          <p>This game or application could not be found or is currently unpublished.</p>
          <Link to="/" className="btn btn-primary">
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const activeBuilds = getActiveBuilds(product);
  const isSaved = savedSlugs.includes(product.slug);
  const displayVersion = activeBuilds[0]?.version || product.version || 'TBA';
  const displaySize = activeBuilds[0]?.fileSize || product.fileSize || 'TBA';

  function handleToggleSave() {
    const nextLib = toggleSavedProduct(product.slug);
    setSavedSlugs(nextLib.savedSlugs);
    if (onLibraryChange) onLibraryChange(nextLib);
  }

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': product.productType === 'app' ? 'SoftwareApplication' : 'VideoGame',
    name: product.name,
    description: product.fullDescription || product.shortDescription,
    applicationCategory: product.category,
    operatingSystem: (product.platforms || []).join(', '),
    author: {
      '@type': 'Organization',
      name: product.developer || 'Creovate Studio',
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
      availability:
        activeBuilds.length > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/PreOrder',
    },
  };

  return (
    <>
      <SeoHead
        title={`${product.name} — ${settings?.storeName || 'Creovate Store'}`}
        description={product.shortDescription}
        path={`/game/${product.slug}`}
        image={product.bannerUrl || product.iconUrl || '/creovate-logo.png'}
        type="product"
        gscVerification={settings?.gscVerification}
        structuredData={structuredData}
      />

      <div className="page-container">
        <div className="breadcrumb-row">
          <Link to="/games" className="back-link">
            <ArrowLeft size={16} /> Back to Catalogue
          </Link>
        </div>

        {/* Hero / Header Card */}
        <section className="detail-hero-card">
          <div className="detail-banner-wrap">
            <ProductBanner src={product.bannerUrl} name={product.name} category={product.category} />
          </div>

          <div className="detail-header-content">
            <div className="detail-identity">
              <ProductIcon src={product.iconUrl} name={product.name} type={product.productType} size={76} />
              <div>
                <div className="detail-badges">
                  <span className="badge-navy">{product.category}</span>
                  {product.genre && <span className="badge-light">{product.genre}</span>}
                </div>
                <h1>{product.name}</h1>
                <p className="detail-dev">By {product.developer || 'Creovate Studio'}</p>
              </div>
            </div>

            <div className="detail-stats-strip">
              <div>
                <span>Version</span>
                <strong>{displayVersion}</strong>
              </div>
              <div>
                <span>File Size</span>
                <strong>{displaySize}</strong>
              </div>
              <div>
                <span>Release Date</span>
                <strong>{product.releaseDate || 'Coming Soon'}</strong>
              </div>
              <div>
                <span>Updated</span>
                <strong>
                  {product.updatedAt ? new Date(product.updatedAt).toLocaleDateString() : 'TBA'}
                </strong>
              </div>
              {product.downloadCount > 0 && (
                <div>
                  <span>Downloads</span>
                  <strong>{product.downloadCount.toLocaleString()}</strong>
                </div>
              )}
              {product.ratingCount > 0 && product.ratingAverage !== null && (
                <div>
                  <span>Rating</span>
                  <strong>
                    <Star size={14} fill="currentColor" /> {Number(product.ratingAverage).toFixed(1)} ({product.ratingCount})
                  </strong>
                </div>
              )}
            </div>

            <div className="detail-platforms-row">
              <span>Supported Platforms:</span>
              <PlatformPills platforms={product.platforms} />
            </div>

            {/* Build-dependent Action Buttons */}
            <div className="detail-actions-panel">
              {activeBuilds.length > 0 ? (
                <div className="build-buttons-row">
                  {activeBuilds.map((build) => (
                    <button
                      key={build.id}
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setSelectedBuild(build)}
                    >
                      {build.releaseType === 'browser_game' ? (
                        <>
                          <Globe size={17} /> Play Now ({build.version})
                        </>
                      ) : build.releaseType === 'mediafire' ? (
                        <>
                          <ExternalLink size={17} /> Download for {build.platform} ({build.fileSize || build.version})
                        </>
                      ) : (
                        <>
                          {build.platform === 'Android' ? <Smartphone size={17} /> : <Download size={17} />}
                          Install / Download {build.platform} (.{build.fileFormat.toUpperCase()} · {build.fileSize})
                        </>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="unavailable-build-box">
                  <button type="button" className="btn btn-disabled" disabled>
                    <Download size={17} /> Coming Soon — No Downloadable Build Yet
                  </button>
                  <p>
                    <Info size={14} /> This title is currently a catalogue entry. Download and installation buttons will activate automatically once an official verified build is published by Creovate Studio.
                  </p>
                </div>
              )}

              <button
                type="button"
                className={`btn ${isSaved ? 'btn-saved' : 'btn-secondary'}`}
                onClick={handleToggleSave}
              >
                <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
                {isSaved ? 'Saved in Library' : 'Save to Library'}
              </button>
            </div>
          </div>
        </section>

        {/* Screenshots Gallery */}
        {Array.isArray(product.screenshots) && product.screenshots.length > 0 && (
          <section className="detail-panel">
            <h2>Screenshots</h2>
            <div className="screenshots-grid">
              {product.screenshots.map((shot, idx) => (
                <button
                  key={`${shot.url}-${idx}`}
                  type="button"
                  className="screenshot-thumb"
                  onClick={() => setLightboxUrl(shot.url)}
                >
                  <img
                    src={shot.url}
                    alt={shot.caption || `${product.name} screenshot ${idx + 1}`}
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Main Content Grid: Description + Requirements + Changelog */}
        <div className="detail-columns">
          <div className="detail-main-col">
            <section className="detail-panel">
              <h2>About {product.name}</h2>
              <p className="detail-full-desc">{product.fullDescription || product.shortDescription}</p>
            </section>

            <section className="detail-panel">
              <h2>System Requirements</h2>
              <div className="reqs-grid">
                <div className="req-box">
                  <h3>Minimum Requirements</h3>
                  <RequirementsList reqs={product.minRequirements} />
                </div>
                <div className="req-box">
                  <h3>Recommended Requirements</h3>
                  <RequirementsList reqs={product.recRequirements} />
                </div>
              </div>
            </section>
          </div>

          <aside className="detail-side-col">
            <section className="detail-panel">
              <h2>Changelog &amp; Releases</h2>
              {Array.isArray(product.changelog) && product.changelog.length > 0 ? (
                <ul className="changelog-list">
                  {product.changelog.map((entry, idx) => (
                    <li key={idx}>
                      <div className="changelog-head">
                        <strong>v{entry.version}</strong>
                        <span><Calendar size={12} /> {entry.date || 'Release'}</span>
                      </div>
                      <p>{entry.notes}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted-copy">
                  No release changelog entries published yet. Version history will appear here once builds go live.
                </p>
              )}
            </section>

            <section className="detail-panel">
              <h2>Package Verification</h2>
              <div className="verify-list">
                <div>
                  <ShieldCheck size={16} />
                  <span>Publisher: <strong>{product.developer || 'Creovate Studio'}</strong></span>
                </div>
                <div>
                  <HardDrive size={16} />
                  <span>Distribution: <strong>{activeBuilds.length ? activeBuilds.map((b) => b.platform).join(', ') : 'Pending Release'}</strong></span>
                </div>
                <div>
                  <Monitor size={16} />
                  <span>Native OS consent preserved on Android &amp; Windows</span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>

      {selectedBuild && (
        <DownloadModal
          product={product}
          build={selectedBuild}
          onClose={() => setSelectedBuild(null)}
          onCompleted={() => onLibraryChange && onLibraryChange(readDeviceLibrary())}
        />
      )}

      {lightboxUrl && (
        <div className="lightbox-backdrop" onClick={() => setLightboxUrl(null)} role="dialog" aria-modal="true">
          <button type="button" className="lightbox-close" onClick={() => setLightboxUrl(null)} aria-label="Close image">
            <X size={24} />
          </button>
          <img src={lightboxUrl} alt="Screenshot preview" className="lightbox-img" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </>
  );
}

function RequirementsList({ reqs }) {
  if (!reqs || Object.values(reqs).every((v) => !v)) {
    return <p className="muted-copy">System specifications to be announced.</p>;
  }
  const rows = [
    ['OS', reqs.os],
    ['Processor', reqs.processor],
    ['Memory', reqs.memory],
    ['Graphics', reqs.graphics],
    ['Storage', reqs.storage],
  ].filter(([, val]) => Boolean(val));

  return (
    <dl className="req-dl">
      {rows.map(([label, val]) => (
        <div key={label}>
          <dt><Cpu size={13} /> {label}</dt>
          <dd>{val}</dd>
        </div>
      ))}
    </dl>
  );
}
