import React from 'react';
import { Link } from 'react-router-dom';
import { Monitor, Smartphone, Globe, Star, ChevronRight } from 'lucide-react';
import { ProductBanner, ProductIcon } from './ProductArtwork.jsx';
import { formatReleaseLabel, getActiveBuilds, hasAvailableBuild } from '../utils/catalog.js';

export function PlatformPills({ platforms = [] }) {
  return (
    <div className="platform-pills">
      {platforms.includes('Android') && (
        <span className="platform-pill" title="Android">
          <Smartphone size={12} /> Android
        </span>
      )}
      {platforms.includes('Windows') && (
        <span className="platform-pill" title="Windows">
          <Monitor size={12} /> Windows
        </span>
      )}
      {platforms.includes('Browser') && (
        <span className="platform-pill" title="Browser">
          <Globe size={12} /> Web
        </span>
      )}
    </div>
  );
}

export default function ProductCard({ product, variant = 'grid' }) {
  const available = hasAvailableBuild(product);
  const activeBuilds = getActiveBuilds(product);
  const displayVersion = activeBuilds[0]?.version || product.version || 'TBA';
  const displaySize = activeBuilds[0]?.fileSize || product.fileSize || 'TBA';
  const releaseLabel = formatReleaseLabel(product);

  return (
    <Link to={`/game/${product.slug}`} className={`product-card product-card-${variant}`}>
      <div className="product-card-cover">
        <ProductBanner src={product.bannerUrl} name={product.name} category={product.category} />
        <span className={`release-badge ${available ? 'is-live' : 'is-soon'}`}>
          {releaseLabel}
        </span>
      </div>

      <div className="product-card-body">
        <div className="product-card-top">
          <ProductIcon
            src={product.iconUrl}
            name={product.name}
            type={product.productType}
            size={48}
          />
          <div className="product-card-meta">
            <h3>{product.name}</h3>
            <p className="product-card-genre">
              {product.category} · {product.genre || product.productType}
            </p>
          </div>
          <ChevronRight size={18} className="product-card-arrow" aria-hidden="true" />
        </div>

        <p className="product-card-desc">{product.shortDescription}</p>

        <div className="product-card-footer">
          <PlatformPills platforms={product.platforms} />
          <div className="product-card-specs">
            {product.ratingCount > 0 && product.ratingAverage !== null && (
              <span className="rating-chip">
                <Star size={12} fill="currentColor" /> {Number(product.ratingAverage).toFixed(1)}
              </span>
            )}
            <span>v{displayVersion}</span>
            <span>·</span>
            <span>{displaySize}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
