import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, XCircle } from 'lucide-react';
import ProductCard from '../components/ProductCard.jsx';
import SeoHead from '../components/SeoHead.jsx';
import { CATEGORIES, PLATFORMS, categorySlugToName } from '../utils/catalog.js';

export default function CatalogPage({ products = [], mode = 'games', settings }) {
  const { slug, platform } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialSort = searchParams.get('sort') || 'recent';
  const [localQuery, setLocalQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPlatform, setSelectedPlatform] = useState('All');
  const [sortBy, setSortBy] = useState(initialSort);

  useEffect(() => {
    setLocalQuery(searchParams.get('q') || '');
    if (searchParams.get('sort')) setSortBy(searchParams.get('sort'));
  }, [searchParams]);

  useEffect(() => {
    if (mode === 'category' && slug) {
      setSelectedCategory(categorySlugToName(slug) || 'All');
    } else if (mode === 'apps') {
      setSelectedCategory('Tools and Applications');
    } else {
      setSelectedCategory('All');
    }

    if (mode === 'platform' && platform) {
      const match = PLATFORMS.find((p) => p.slug === platform.toLowerCase());
      setSelectedPlatform(match ? match.name : 'All');
    } else {
      setSelectedPlatform('All');
    }
  }, [mode, slug, platform]);

  const pageMeta = useMemo(() => {
    if (mode === 'apps') {
      return {
        title: `Apps & Tools — ${settings?.storeName || 'Creovate Store'}`,
        heading: 'Tools & Applications',
        subtitle: 'Productivity utilities and studio software built for Windows, Android, and Web.',
        path: '/apps',
      };
    }
    if (mode === 'category') {
      const catName = slug ? categorySlugToName(slug) : null;
      return {
        title: `${catName || 'Categories'} — ${settings?.storeName || 'Creovate Store'}`,
        heading: catName ? `${catName} Catalogue` : 'All Categories',
        subtitle: catName
          ? `Browse ${catName} games and experiences on Creovate Store.`
          : 'Select a category to filter games and applications.',
        path: slug ? `/categories/${slug}` : '/categories',
      };
    }
    if (mode === 'platform') {
      const plat = PLATFORMS.find((p) => p.slug === String(platform || '').toLowerCase());
      return {
        title: `${plat ? plat.label : 'Platform'} — ${settings?.storeName || 'Creovate Store'}`,
        heading: plat ? `${plat.label} Catalogue` : 'Browse by Platform',
        subtitle: plat?.description || 'Filter titles by supported platform.',
        path: `/platform/${platform || 'android'}`,
      };
    }
    if (mode === 'search') {
      return {
        title: `${localQuery ? `Search: ${localQuery}` : 'Search'} — ${settings?.storeName || 'Creovate Store'}`,
        heading: localQuery ? `Results for “${localQuery}”` : 'Search Creovate Store',
        subtitle: 'Search by game name, category, genre, or target platform.',
        path: '/search',
      };
    }
    return {
      title: `Games — ${settings?.storeName || 'Creovate Store'}`,
      heading: 'All Games',
      subtitle: 'Original titles and upcoming releases crafted by Creovate Studio.',
      path: '/games',
    };
  }, [mode, slug, platform, localQuery, settings]);

  const filtered = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (mode === 'games' && p.productType === 'app') return false;
      if (mode === 'apps' && p.productType !== 'app' && p.category !== 'Tools and Applications') {
        return false;
      }
      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (selectedPlatform !== 'All' && !(p.platforms || []).includes(selectedPlatform)) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.category} ${p.genre} ${p.shortDescription} ${(p.platforms || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') {
        return (b.downloadCount || 0) + (b.viewCount || 0) - ((a.downloadCount || 0) + (a.viewCount || 0));
      }
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [products, mode, selectedCategory, selectedPlatform, localQuery, sortBy]);

  function handleQueryChange(val) {
    setLocalQuery(val);
    const next = new URLSearchParams(searchParams);
    if (val.trim()) next.set('q', val);
    else next.delete('q');
    setSearchParams(next, { replace: true });
  }

  return (
    <>
      <SeoHead
        title={pageMeta.title}
        description={pageMeta.subtitle}
        path={pageMeta.path}
        gscVerification={settings?.gscVerification}
      />

      <div className="page-container">
        <div className="page-banner-head">
          <h1>{pageMeta.heading}</h1>
          <p>{pageMeta.subtitle}</p>
        </div>

        {mode === 'category' && !slug && (
          <div className="category-grid catalog-cat-overview">
            {CATEGORIES.map((cat) => {
              const count = products.filter(
                (p) => p.category?.toLowerCase() === cat.name.toLowerCase()
              ).length;
              return (
                <Link key={cat.slug} to={`/categories/${cat.slug}`} className="category-tile">
                  <div className="category-tile-main">
                    <strong>{cat.name}</strong>
                    <span>{cat.description}</span>
                  </div>
                  <span className="count-pill">{count}</span>
                </Link>
              );
            })}
          </div>
        )}

        <div className="catalog-toolbar">
          <div className="catalog-search-input">
            <Search size={16} />
            <input
              type="search"
              placeholder="Filter by name, genre, or platform..."
              value={localQuery}
              onChange={(e) => handleQueryChange(e.target.value)}
            />
          </div>

          <div className="catalog-selects">
            <label className="select-wrap">
              <span>Category</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="select-wrap">
              <span>Platform</span>
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
              >
                <option value="All">All Platforms</option>
                {PLATFORMS.map((p) => (
                  <option key={p.slug} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="select-wrap">
              <span><SlidersHorizontal size={13} /> Sort</span>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="recent">Recently Added</option>
                <option value="popular">Most Popular</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </label>
          </div>
        </div>

        {mode === 'search' && !localQuery.trim() && selectedCategory === 'All' && selectedPlatform === 'All' ? (
          <div className="empty-state-card">
            <Search size={32} />
            <h2>Start searching Creovate Store</h2>
            <p>
              Type a game title (for example, “The Abandoned Hospital” or “Wild Frontier”), a genre, or a platform above.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state-card">
            <XCircle size={32} />
            <h2>No matching results</h2>
            <p>
              No products matched your current search or filter combination. Try clearing filters or browsing all games.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setLocalQuery('');
                setSelectedCategory('All');
                setSelectedPlatform('All');
                setSearchParams({}, { replace: true });
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="product-grid">
            {filtered.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
