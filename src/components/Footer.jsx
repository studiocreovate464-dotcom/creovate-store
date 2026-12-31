import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo.jsx';

export default function Footer({ settings }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <Link to="/" className="footer-brand">
            <BrandLogo src={settings?.brandLogoUrl} size={34} />
            <div>
              <strong>{settings?.storeName || 'Creovate Store'}</strong>
              <span>Creovate Studio Marketplace</span>
            </div>
          </Link>
          <p className="footer-desc">
            {settings?.storeDescription ||
              'Official game and application marketplace by Creovate Studio for Android, Windows, and Browser experiences.'}
          </p>
        </div>

        <div className="footer-links-grid">
          <div>
            <h4>Marketplace</h4>
            <ul>
              <li><Link to="/games">Games</Link></li>
              <li><Link to="/apps">Apps &amp; Tools</Link></li>
              <li><Link to="/categories">Categories</Link></li>
              <li><Link to="/library">Downloads &amp; Library</Link></li>
            </ul>
          </div>

          <div>
            <h4>Platforms</h4>
            <ul>
              <li><Link to="/platform/android">Android APKs</Link></li>
              <li><Link to="/platform/windows">Windows PC</Link></li>
              <li><Link to="/platform/browser">Browser Games</Link></li>
            </ul>
          </div>

          <div>
            <h4>Creovate Studio</h4>
            <ul>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Contact</Link></li>
              <li><Link to="/privacy">Privacy Policy</Link></li>
              <li><Link to="/terms">Terms</Link></li>
              <li><Link to="/admin">Admin Portal</Link></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Creovate Studio. All rights reserved.</span>
        <span>creovate.in.net · Prices shown in INR where applicable</span>
      </div>
    </footer>
  );
}
