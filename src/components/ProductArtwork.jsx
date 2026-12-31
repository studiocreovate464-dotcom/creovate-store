import React, { useEffect, useState } from 'react';
import { Gamepad2, AppWindow } from 'lucide-react';

export function ProductIcon({ src, name, type = 'game', size = 52 }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="product-icon-fallback"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {type === 'app' ? <AppWindow size={Math.round(size * 0.48)} /> : <Gamepad2 size={Math.round(size * 0.48)} />}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} icon`}
      width={size}
      height={size}
      className="product-icon-img"
      style={{ width: size, height: size }}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export function ProductBanner({ src, name, category, className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`product-banner-fallback ${className}`}>
        <span className="banner-fallback-cat">{category}</span>
        <strong>{name}</strong>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} promotional banner`}
      className={`product-banner-img ${className}`}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
