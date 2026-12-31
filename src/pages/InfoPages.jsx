import React from 'react';
import { Link } from 'react-router-dom';
import SeoHead from '../components/SeoHead.jsx';

export function AboutPage({ settings }) {
  return (
    <div className="page-container narrow-page">
      <SeoHead
        title={`About — ${settings?.storeName || 'Creovate Store'}`}
        description="Learn about Creovate Store, the official game and app distribution platform by Creovate Studio."
        path="/about"
        gscVerification={settings?.gscVerification}
      />
      <div className="detail-panel prose-panel">
        <h1>About Creovate Store</h1>
        <p>
          <strong>Creovate Store</strong> (<code>creovate.in.net</code>) is the official digital storefront created by{' '}
          <strong>Creovate Studio</strong> for Android, Windows, and Browser games and applications.
        </p>
        <p>
          Every listing on Creovate Store is curated and verified directly by our studio team. Catalogue entries clearly distinguish between upcoming projects in development and confirmed downloadable builds—so users never encounter deceptive buttons or placeholder binaries.
        </p>
        <h2>Platform Philosophy</h2>
        <ul>
          <li><strong>Transparent releases:</strong> Versions, file sizes, changelogs, and system requirements are published clearly.</li>
          <li><strong>OS-native security:</strong> Android APK installations rely on Android’s standard system package installer consent, and Windows packages never execute automatically.</li>
          <li><strong>Free access:</strong> Games and applications on Creovate Store are initially offered free of charge (with any future pricing displayed in INR where applicable).</li>
        </ul>
      </div>
    </div>
  );
}

export function ContactPage({ settings }) {
  const email = settings?.contactEmail || 'support@creovate.in.net';
  return (
    <div className="page-container narrow-page">
      <SeoHead
        title={`Contact — ${settings?.storeName || 'Creovate Store'}`}
        description="Contact Creovate Studio for Creovate Store support, bug reports, or release inquiries."
        path="/contact"
        gscVerification={settings?.gscVerification}
      />
      <div className="detail-panel prose-panel">
        <h1>Contact Creovate Studio</h1>
        <p>
          Need assistance with a download, want to report a broken release link, or have feedback about a Creovate Studio game?
        </p>
        <div className="contact-box">
          <div>
            <span>Support Email</span>
            <strong><a href={`mailto:${email}`}>{email}</a></strong>
          </div>
          <div>
            <span>Official Domain</span>
            <strong>{settings?.websiteUrl || 'https://creovate.in.net'}</strong>
          </div>
        </div>
        <p className="muted-copy">
          When reporting a download or installation issue, please include the product name, version, and your device OS (Android or Windows).
        </p>
      </div>
    </div>
  );
}

export function PrivacyPage({ settings }) {
  return (
    <div className="page-container narrow-page">
      <SeoHead
        title={`Privacy Policy — ${settings?.storeName || 'Creovate Store'}`}
        description="Privacy Policy for Creovate Store by Creovate Studio."
        path="/privacy"
        gscVerification={settings?.gscVerification}
      />
      <div className="detail-panel prose-panel">
        <h1>Privacy Policy</h1>
        <p>Effective date: December 31, 2026</p>
        <p>
          Creovate Store respects user privacy and collects only the minimal operational information needed to deliver downloads and measure aggregate release performance.
        </p>
        <h2>Information Processed</h2>
        <ul>
          <li><strong>Aggregate Product Analytics:</strong> When you view a product page or initiate a download, the store records an anonymous view or download count along with the target platform (Android, Windows, or Browser).</li>
          <li><strong>Device Library Preferences:</strong> Bookmarked titles and your personal download history are stored locally in your browser’s storage and are not sold or shared with third-party advertisers.</li>
          <li><strong>External Release Hosts:</strong> Large game downloads hosted via MediaFire or external Browser Games are subject to those external hosts’ respective privacy policies once you navigate to them.</li>
        </ul>
        <p style={{ marginTop: 16 }}>
          Looking for the dedicated game policy? <Link to="/privacy-policy" className="table-link">View The Abandoned Hospital Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}

export function AbandonedHospitalPrivacyPage({ settings }) {
  return (
    <div className="page-container narrow-page">
      <SeoHead
        title="Privacy Policy — The Abandoned Hospital | Creovate Studio"
        description="Privacy Policy for The Abandoned Hospital, developed by Creovate Studio."
        path="/privacy-policy"
        gscVerification={settings?.gscVerification}
      />
      <div className="detail-panel prose-panel">
        <p><Link to="/" className="table-link">← Back to Creovate Store</Link></p>
        <h1>Privacy Policy — The Abandoned Hospital</h1>
        <p className="muted-copy">Last updated: 31 December 2026</p>
        <p>
          <strong>The Abandoned Hospital</strong> (&quot;the game&quot;) is developed by Creovate Studio.
        </p>
        <h2>What we collect</h2>
        <p>
          We do not collect, store or sell personal information. The game has no accounts, no sign-in and no chat.
        </p>
        <h2>What is stored on your device</h2>
        <p>
          The game saves your settings and progress (for example volume and your current day) on your own device. This data never leaves your device.
        </p>
        <h2>Internet use</h2>
        <ul>
          <li>
            The game may contact <a href="https://creovate.info" target="_blank" rel="noreferrer" className="table-link">creovate.info</a> to check whether a newer version is available.
          </li>
          <li>
            The game may load poster images (in-game advertisements) from our hosting providers. Like any internet request, this lets those services see your IP address. We do not use it to identify you.
          </li>
        </ul>
        <h2>Children</h2>
        <p>The game contains horror content and is not intended for young children.</p>
        <h2>Changes</h2>
        <p>If we change this policy, we will update this page and its date.</p>
        <h2>Contact</h2>
        <p>
          <a href="mailto:creovate.studio@outlook.com" className="table-link">creovate.studio@outlook.com</a>
        </p>
      </div>
    </div>
  );
}

export function TermsPage({ settings }) {
  return (
    <div className="page-container narrow-page">
      <SeoHead
        title={`Terms of Service — ${settings?.storeName || 'Creovate Store'}`}
        description="Terms of Service for Creovate Store by Creovate Studio."
        path="/terms"
        gscVerification={settings?.gscVerification}
      />
      <div className="detail-panel prose-panel">
        <h1>Terms of Service</h1>
        <p>Effective date: December 31, 2026</p>
        <p>
          By accessing Creovate Store (<code>creovate.in.net</code>), you agree to use published builds and catalogue materials strictly for lawful personal entertainment or evaluation in accordance with each product’s license.
        </p>
        <ul>
          <li>All official Creovate Studio trademarks, logos, and original game assets remain the intellectual property of Creovate Studio.</li>
          <li>Do not redistribute modified packages or bypass administrative controls on this platform.</li>
          <li>Creovate Studio reserves the right to update, pause, or withdraw any release build at any time for maintenance or security updates.</li>
        </ul>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="page-container">
      <SeoHead title="Page Not Found — Creovate Store" path="/404" noIndex />
      <div className="empty-state-card">
        <h1>404 — Page not found</h1>
        <p>The page you requested does not exist on Creovate Store.</p>
        <Link to="/" className="btn btn-primary">Return Home</Link>
      </div>
    </div>
  );
}
