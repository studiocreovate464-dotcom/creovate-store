import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Search,
  Home,
  Gamepad2,
  AppWindow,
  Grid2X2,
  Download,
  User,
  Menu,
  X,
  Shield,
  Bookmark,
} from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';
import { ProductIcon } from './ProductArtwork.jsx';

export default function Header({ settings, products = [], libraryCount = 0 }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const inputRef = useRef(null);
  const searchWrapRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const liveMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        const hay = `${p.name} ${p.category} ${p.genre} ${(p.platforms || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);
  }, [products, query]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = query.trim();
    setSearchFocused(false);
    setMobileOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <Link to="/" className="header-brand" onClick={() => setMobileOpen(false)}>
          <BrandLogo src={settings?.brandLogoUrl} size={40} />
          <div className="header-brand-text">
            <span className="brand-title">{settings?.storeName || 'Creovate Store'}</span>
            <span className="brand-sub">CREOVATE STUDIO</span>
          </div>
        </Link>

        <nav className="desktop-nav" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <Home size={16} /> Home
          </NavLink>
          <NavLink to="/games" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <Gamepad2 size={16} /> Games
          </NavLink>
          <NavLink to="/apps" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <AppWindow size={16} /> Apps
          </NavLink>
          <NavLink to="/categories" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <Grid2X2 size={16} /> Categories
          </NavLink>
          <NavLink to="/library" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            <Download size={16} /> Library
          </NavLink>
        </nav>

        <div className="header-search-wrap" ref={searchWrapRef}>
          <form className="header-search" onSubmit={handleSearchSubmit} role="search">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              placeholder="Search games, apps, platforms..."
              aria-label="Search games and apps"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
            />
            <kbd className="search-kbd">⌘K</kbd>
          </form>

          {searchFocused && query.trim() !== '' && (
            <div className="live-search-dropdown" role="listbox">
              {liveMatches.length > 0 ? (
                <>
                  {liveMatches.map((item) => (
                    <Link
                      key={item.id}
                      to={`/game/${item.slug}`}
                      className="live-search-item"
                      onClick={() => setSearchFocused(false)}
                    >
                      <ProductIcon src={item.iconUrl} name={item.name} type={item.productType} size={36} />
                      <div className="live-search-text">
                        <strong>{item.name}</strong>
                        <span>
                          {item.category} · {(item.platforms || []).join(', ')}
                        </span>
                      </div>
                    </Link>
                  ))}
                  <button
                    type="button"
                    className="live-search-all"
                    onClick={handleSearchSubmit}
                  >
                    View all results for “{query.trim()}”
                  </button>
                </>
              ) : (
                <div className="live-search-empty">
                  No matching games or apps found for “{query.trim()}”.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="header-profile-wrap" ref={profileRef}>
          <button
            type="button"
            className="profile-btn"
            aria-label="Account and Library menu"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((v) => !v)}
          >
            <User size={18} />
            {libraryCount > 0 && <span className="profile-badge">{libraryCount}</span>}
          </button>

          {profileOpen && (
            <div className="profile-dropdown">
              <div className="profile-dropdown-head">
                <strong>Creovate Account</strong>
                <span>Device Library &amp; Studio Tools</span>
              </div>
              <Link to="/library" className="profile-menu-item" onClick={() => setProfileOpen(false)}>
                <Bookmark size={16} /> My Library &amp; Downloads
              </Link>
              <Link to="/admin" className="profile-menu-item" onClick={() => setProfileOpen(false)}>
                <Shield size={16} /> Studio Admin Portal
              </Link>
            </div>
          )}
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-drawer">
          <form className="mobile-search" onSubmit={handleSearchSubmit} role="search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search games, apps, categories..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </form>
          <nav className="mobile-nav-list" aria-label="Mobile navigation">
            <NavLink to="/" end onClick={() => setMobileOpen(false)}>
              <Home size={18} /> Home
            </NavLink>
            <NavLink to="/games" onClick={() => setMobileOpen(false)}>
              <Gamepad2 size={18} /> Games
            </NavLink>
            <NavLink to="/apps" onClick={() => setMobileOpen(false)}>
              <AppWindow size={18} /> Apps
            </NavLink>
            <NavLink to="/categories" onClick={() => setMobileOpen(false)}>
              <Grid2X2 size={18} /> Categories
            </NavLink>
            <NavLink to="/library" onClick={() => setMobileOpen(false)}>
              <Download size={18} /> Downloads &amp; Library
            </NavLink>
            <NavLink to="/admin" onClick={() => setMobileOpen(false)}>
              <Shield size={18} /> Admin Dashboard
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  );
}
