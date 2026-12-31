import React, { useEffect, useState } from 'react';

/**
 * Renders the official Creovate Studio logo cleanly with zero stretching,
 * falling back to PNG and then to a crisp monogram badge so broken image boxes never appear.
 */
export default function BrandLogo({ src = '/creovate-logo.webp', size = 40, alt = 'Creovate Studio logo', className = '' }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [src]);

  const activeSrc = stage === 0 ? src || '/creovate-logo.webp' : stage === 1 ? '/creovate-logo.png' : null;

  if (!activeSrc) {
    return (
      <span
        className={`brand-fallback ${className}`}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.48) }}
        aria-label={alt}
      >
        C
      </span>
    );
  }

  return (
    <span
      className={`brand-logo-wrap ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={activeSrc}
        alt={alt}
        width={size}
        height={size}
        className="brand-logo-img"
        decoding="async"
        onError={() => setStage((s) => s + 1)}
      />
    </span>
  );
}
