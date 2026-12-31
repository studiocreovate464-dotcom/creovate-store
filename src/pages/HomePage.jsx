import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  Download,
  ExternalLink,
  Globe,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Clock3,
  TrendingUp,
} from 'lucide-react';
import ProductCard, { PlatformPills } from '../components/ProductCard.jsx';
import { ProductBanner, ProductIcon } from '../components/ProductArtwork.jsx';
import DownloadModal from '../components/DownloadModal.jsx';
import SeoHead from '../components/SeoHead.jsx';
import {
  CATEGORIES,
  PLATFORMS,
  getActiveBuilds,
  getPrimaryBuild,
  hasAvailableBuild,
} from '../utils/catalog.js';

export default function HomePage({ settings, products = [], loading }) {
  const [downloadTarget, setDownloadTarget] = useState(null);

  const featuredProduct = useMemo(() => {
    if (!products.length) return null;
    if (settings?.featuredProductId) {
      const byId = products.find((p) => p.id === settings.featuredProductId);
      if (byId) return byId;
    }
    return products.find((p) => p.isFeatured) || products[0];
  }, [products, settings]);

  const trendingGames = useMemo(() => {
    const flagged = products.filter((p) => p.isTrending);
    return (flagged.length ? flagged : products).slice(0, 6);
  }, [products]);

  const recentlyAdded = useMemo(() => {
    return [...products]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 6);
  }, [products]);

  const popularGames = useMemo(() => {
    return [...products]
      .sort((a, b) => (b.downloadCount || 0) + (b.viewCount || 0) - ((a.downloadCount || 0) + (a.viewCount || 0)))
      .slice(0, 6);
  }, [products]);

  const featuredBuild = featuredProduct ? getPrimaryBuild(featuredProduct) : null;
  const featuredAvailable = featuredProduct ? hasAvailableBuild(featuredProduct) : false;

  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: settings?.storeName || 'Creovate Store',
    url: 'https://creovate.in.net',
    potentialAction: {
      '@type': 'SearchAction',
      target: 'https://creovate.in.net/search?q={search_term_string}',
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <>
      <SeoHead
        title={`${settings?.storeName || 'Creovate Store'} — Official Games & Apps by Creovate Studio`}
        description={
          settings?.storeDescription ||
          'Discover and download official games and applications from Creovate Studio for Android, Windows, and Browser.'
        }
        path="/"
        gscVerification={settings?.gscVerification}
        structuredData={websiteJsonLd}
      />

      <div className="page-container">
        {/* Featured Hero */}
        <section className="hero-section" aria-label="Featured release">
          {loading ? (
            <div className="hero-skeleton" />
          ) : featuredProduct ? (
            <div className="hero-card">
              <div className="hero-content">
                <span className="hero-eyebrow">
                  <Sparkles size={14} /> FEATURED BY CREOVATE STUDIO
                </span>
                <h1>{featuredProduct.name}</h1>
                <p className="hero-subtitle">{featuredProduct.shortDescription}</p>
                <div className="hero-meta-row">
                  <PlatformPills platforms={featuredProduct.platforms} />
                  <span className="hero-category-chip">{featuredProduct.category}</span>
                  <span className="hero-version-chip">
                    {featuredAvailable ? `v${featuredBuild?.version || featuredProduct.version}` : 'Catalogue Entry · Coming Soon'}
                  </span>
                </div>
                <div className="hero-actions">
                  <Link to={`/game/${featuredProduct.slug}`} className="btn btn-primary">
                    View Details <ArrowRight size={16} />
                  </Link>
                  {featuredAvailable && featuredBuild ? (
                    <button
                      type="button"
                      className="btn btn-outline-light"
                      onClick={() => setDownloadTarget({ product: featuredProduct, build: featuredBuild })}
                    >
                      {featuredBuild.releaseType === 'browser_game' ? (
                        <>
                          <ExternalLink size={16} /> Play Now
                        </>
                      ) : (
                        <>
                          <Download size={16} /> Download ({featuredBuild.platform})
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="hero-disabled-note">
                      Download disabled until verified build is published
                    </span>
                  )}
                </div>
              </div>

              <Link to={`/game/${featuredProduct.slug}`} className="hero-banner-box">
                <ProductBanner
                  src={featuredProduct.bannerUrl}
                  name={featuredProduct.name}
                  category={featuredProduct.category}
                />
              </Link>
            </div>
          ) : (
            <div className="hero-card">
              <div className="hero-content">
                <span className="hero-eyebrow">CREOVATE STORE</span>
                <h1>{settings?.heroTitle || 'Original worlds crafted by Creovate Studio.'}</h1>
                <p className="hero-subtitle">
                  {settings?.heroSubtitle ||
                    'Explore upcoming titles and verified packages for Android, Windows, and Web.'}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Marketplace Trust Strip */}
        <section className="trust-strip" aria-label="Store assurances">
          <div className="trust-item">
            <ShieldCheck size={22} />
            <div>
              <strong>Verified Releases Only</strong>
              <span>No placeholder downloads — buttons activate only for real builds</span>
            </div>
          </div>
          <div className="trust-item">
            <Smartphone size={22} />
            <div>
              <strong>Android &amp; Windows Ready</strong>
              <span>Direct packages, MediaFire large builds, and Browser Games</span>
            </div>
          </div>
          <div className="trust-item">
            <Clock3 size={22} />
            <div>
              <strong>Active Studio Catalogue</strong>
              <span>Direct updates and changelogs from Creovate Studio</span>
            </div>
          </div>
        </section>

        {/* Trending Games */}
        <section className="store-section">
          <div className="section-header">
            <div>
              <h2>
                <TrendingUp size={20} className="section-icon" /> Trending Games
              </h2>
              <p>Highlighted titles currently in spotlight on Creovate Store</p>
            </div>
            <Link to="/games" className="section-link">
              View all games <ChevronRight size={16} />
            </Link>
          </div>
          <div className="product-grid">
            {trendingGames.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>

        {/* Categories */}
        <section className="store-section">
          <div className="section-header">
            <div>
              <h2>Browse by Category</h2>
              <p>Explore games and tools across every genre</p>
            </div>
            <Link to="/categories" className="section-link">
              All categories <ChevronRight size={16} />
            </Link>
          </div>
          <div className="category-grid">
            {CATEGORIES.map((cat) => {
              const count = products.filter(
                (p) => p.category?.toLowerCase() === cat.name.toLowerCase()
              ).length;
              return (
                <Link
                  key={cat.slug}
                  to={`/categories/${cat.slug}`}
                  className="category-tile"
                >
                  <div className="category-tile-main">
                    <strong>{cat.name}</strong>
                    <span>{cat.description}</span>
                  </div>
                  <div className="category-tile-right">
                    <span className="count-pill">{count}</span>
                    <ChevronRight size={16} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Recently Added */}
        <section className="store-section">
          <div className="section-header">
            <div>
              <h2>Recently Added</h2>
              <p>Latest catalogue listings and studio releases</p>
            </div>
            <Link to="/games?sort=recent" className="section-link">
              See recent <ChevronRight size={16} />
            </Link>
          </div>
          <div className="product-grid">
            {recentlyAdded.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>

        {/* Popular Games */}
        <section className="store-section">
          <div className="section-header">
            <div>
              <h2>Popular Games</h2>
              <p>Ranked by storefront views and verified build downloads</p>
            </div>
            <Link to="/games?sort=popular" className="section-link">
              See popular <ChevronRight size={16} />
            </Link>
          </div>
          <div className="compact-list-grid">
            {popularGames.map((prod, idx) => {
              const activeBuilds = getActiveBuilds(prod);
              return (
                <Link key={prod.id} to={`/game/${prod.slug}`} className="compact-product-row">
                  <span className="rank-num">{idx + 1}</span>
                  <ProductIcon src={prod.iconUrl} name={prod.name} type={prod.productType} size={46} />
                  <div className="compact-row-info">
                    <strong>{prod.name}</strong>
                    <span>
                      {prod.category} · {(prod.platforms || []).join(' / ')}
                    </span>
                  </div>
                  <span className={`mini-status ${activeBuilds.length ? 'live' : 'soon'}`}>
                    {activeBuilds.length ? 'Available' : 'Coming Soon'}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Browse by Platform */}
        <section className="store-section">
          <div className="section-header">
            <div>
              <h2>Browse by Platform</h2>
              <p>Find releases built for your device</p>
            </div>
          </div>
          <div className="platform-cards-grid">
            {PLATFORMS.map((plat) => {
              const count = products.filter((p) => (p.platforms || []).includes(plat.name)).length;
              return (
                <Link key={plat.slug} to={`/platform/${plat.slug}`} className="platform-browse-card">
                  <div className="platform-card-icon">
                    {plat.name === 'Android' ? (
                      <Smartphone size={24} />
                    ) : plat.name === 'Windows' ? (
                      <Monitor size={24} />
                    ) : (
                      <Globe size={24} />
                    )}
                  </div>
                  <div className="platform-card-body">
                    <h3>{plat.label}</h3>
                    <p>{plat.description}</p>
                    <span className="platform-card-count">
                      {count} {count === 1 ? 'listing' : 'listings'} <ChevronRight size={14} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      {downloadTarget && (
        <DownloadModal
          product={downloadTarget.product}
          build={downloadTarget.build}
          onClose={() => setDownloadTarget(null)}
        />
      )}
    </>
  );
}
