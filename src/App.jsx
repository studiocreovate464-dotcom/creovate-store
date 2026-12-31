import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import HomePage from './pages/HomePage.jsx';
import CatalogPage from './pages/CatalogPage.jsx';
import ProductDetailPage from './pages/ProductDetailPage.jsx';
import LibraryPage from './pages/LibraryPage.jsx';
import { AbandonedHospitalPrivacyPage, AboutPage, ContactPage, NotFoundPage, PrivacyPage, TermsPage } from './pages/InfoPages.jsx';
import AdminDashboard from './admin/AdminDashboard.jsx';
import { fetchStoreData } from './utils/api.js';
import { readDeviceLibrary } from './utils/catalog.js';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function StoreShell({ settings, products, loading, loadError, onRetry, library, onLibraryChange, children }) {
  const libCount = (library?.savedSlugs?.length || 0) + (library?.downloads?.length || 0);
  return (
    <div className="store-app">
      <Header settings={settings} products={products} libraryCount={libCount} />
      <main className="store-main">
        {loadError && (
          <div className="page-container">
            <div className="notice-banner notice-error">
              <div>
                <strong>Unable to refresh store catalogue</strong>
                <p>{loadError}</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
                Retry
              </button>
            </div>
          </div>
        )}
        {children}
      </main>
      <Footer settings={settings} />
    </div>
  );
}

export default function App() {
  const [storeData, setStoreData] = useState({
    settings: null,
    products: [],
    loading: true,
    error: '',
  });
  const [library, setLibrary] = useState(() => readDeviceLibrary());

  const loadStore = useCallback(async () => {
    setStoreData((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const data = await fetchStoreData();
      setStoreData({
        settings: data.settings || null,
        products: Array.isArray(data.products) ? data.products : [],
        loading: false,
        error: '',
      });
    } catch (err) {
      setStoreData((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Could not reach Creovate Store API.',
      }));
    }
  }, []);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  const { settings, products, loading, error } = storeData;

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/admin" element={<AdminDashboard onStoreUpdated={loadStore} />} />
          <Route
            path="*"
            element={
              <StoreShell
                settings={settings}
                products={products}
                loading={loading}
                loadError={error}
                onRetry={loadStore}
                library={library}
                onLibraryChange={setLibrary}
              >
                <Routes>
                  <Route path="/" element={<HomePage settings={settings} products={products} loading={loading} />} />
                  <Route path="/games" element={<CatalogPage products={products} mode="games" settings={settings} />} />
                  <Route path="/apps" element={<CatalogPage products={products} mode="apps" settings={settings} />} />
                  <Route path="/categories" element={<CatalogPage products={products} mode="category" settings={settings} />} />
                  <Route path="/categories/:slug" element={<CatalogPage products={products} mode="category" settings={settings} />} />
                  <Route path="/platform/:platform" element={<CatalogPage products={products} mode="platform" settings={settings} />} />
                  <Route path="/search" element={<CatalogPage products={products} mode="search" settings={settings} />} />
                  <Route path="/library" element={<LibraryPage products={products} library={library} settings={settings} />} />
                  <Route
                    path="/game/:slug"
                    element={
                      <ProductDetailPage
                        products={products}
                        settings={settings}
                        onLibraryChange={setLibrary}
                      />
                    }
                  />
                  <Route
                    path="/app/:slug"
                    element={
                      <ProductDetailPage
                        products={products}
                        settings={settings}
                        onLibraryChange={setLibrary}
                      />
                    }
                  />
                  <Route path="/about" element={<AboutPage settings={settings} />} />
                  <Route path="/contact" element={<ContactPage settings={settings} />} />
                  <Route path="/privacy" element={<PrivacyPage settings={settings} />} />
                  <Route path="/privacy-policy" element={<AbandonedHospitalPrivacyPage settings={settings} />} />
                  <Route path="/terms" element={<TermsPage settings={settings} />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </StoreShell>
            }
          />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
