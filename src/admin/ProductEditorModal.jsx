import React, { useState } from 'react';
import { X, Upload, Plus, Trash2, Image as ImageIcon, Loader2, AlertCircle } from 'lucide-react';
import { adminApi } from '../utils/api.js';
import { CATEGORIES, PLATFORMS } from '../utils/catalog.js';

const EMPTY_FORM = {
  name: '',
  slug: '',
  productType: 'game',
  category: 'Horror',
  genre: '',
  developer: 'Creovate Studio',
  shortDescription: '',
  fullDescription: '',
  platforms: ['Windows', 'Android'],
  iconUrl: '',
  bannerUrl: '',
  screenshots: [],
  version: 'TBA',
  fileSize: 'TBA',
  releaseDate: 'Coming Soon',
  minRequirements: { os: '', processor: '', memory: '', graphics: '', storage: '' },
  recRequirements: { os: '', processor: '', memory: '', graphics: '', storage: '' },
  changelog: [],
  isPublished: true,
  isFeatured: false,
  isTrending: false,
  releaseStatus: 'coming_soon',
};

export default function ProductEditorModal({
  product = null,
  csrfToken,
  r2Configured,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(product?.id);
  const [form, setForm] = useState(() =>
    product
      ? {
          ...EMPTY_FORM,
          ...product,
          minRequirements: { ...EMPTY_FORM.minRequirements, ...(product.minRequirements || {}) },
          recRequirements: { ...EMPTY_FORM.recRequirements, ...(product.recRequirements || {}) },
          screenshots: Array.isArray(product.screenshots) ? product.screenshots : [],
          changelog: Array.isArray(product.changelog) ? product.changelog : [],
        }
      : EMPTY_FORM
  );
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [newShotUrl, setNewShotUrl] = useState('');

  function setField(key, val) {
    setForm((prev) => ({ ...prev, [key]: val }));
  }

  function togglePlatform(plat) {
    setForm((prev) => {
      const exists = prev.platforms.includes(plat);
      return {
        ...prev,
        platforms: exists ? prev.platforms.filter((p) => p !== plat) : [...prev.platforms, plat],
      };
    });
  }

  async function handleArtworkUpload(e, slot) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!r2Configured) {
      setError('Cloudflare R2 is not configured. Configure R2 environment variables or paste a valid HTTPS image URL.');
      return;
    }
    setError('');
    setUploadingSlot(slot);
    setUploadProgress(0);
    try {
      const uploaded = await adminApi.uploadFileToR2(csrfToken, {
        file,
        category: 'artwork',
        slot,
        onProgress: setUploadProgress,
      });
      if (slot === 'icon') {
        setField('iconUrl', uploaded.publicUrl);
      } else if (slot === 'banner') {
        setField('bannerUrl', uploaded.publicUrl);
      } else if (slot === 'screenshot') {
        setForm((prev) => ({
          ...prev,
          screenshots: [...prev.screenshots, { url: uploaded.publicUrl, caption: '' }],
        }));
      }
    } catch (err) {
      setError(err.message || 'Artwork upload failed');
    } finally {
      setUploadingSlot('');
      setUploadProgress(0);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = isEdit
        ? await adminApi.updateProduct(csrfToken, { ...form, id: product.id })
        : await adminApi.createProduct(csrfToken, form);
      onSaved(res.product);
    } catch (err) {
      setError(err.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prod-editor-title"
      onClick={onClose}
    >
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="prod-editor-title">{isEdit ? `Edit: ${product.name}` : 'Add New Game or App'}</h2>
            <p className="modal-sub">Manage catalogue metadata, artwork, requirements, and changelog</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close editor">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body admin-form-scroll">
            {error && (
              <div className="notice-banner notice-error">
                <AlertCircle size={18} />
                <div><strong>Save failed</strong><p>{error}</p></div>
              </div>
            )}

            <div className="form-grid-2">
              <label className="form-field">
                <span>Product Name *</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="e.g. The Abandoned Hospital"
                />
              </label>
              <label className="form-field">
                <span>URL Slug (auto if blank)</span>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => setField('slug', e.target.value)}
                  placeholder="e.g. the-abandoned-hospital"
                />
              </label>
              <label className="form-field">
                <span>Listing Type</span>
                <select value={form.productType} onChange={(e) => setField('productType', e.target.value)}>
                  <option value="game">Game</option>
                  <option value="app">App / Tool</option>
                </select>
              </label>
              <label className="form-field">
                <span>Category *</span>
                <select value={form.category} onChange={(e) => setField('category', e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>Genre Subtitle</span>
                <input
                  type="text"
                  value={form.genre}
                  onChange={(e) => setField('genre', e.target.value)}
                  placeholder="e.g. First-person horror escape"
                />
              </label>
              <label className="form-field">
                <span>Developer</span>
                <input
                  type="text"
                  value={form.developer}
                  onChange={(e) => setField('developer', e.target.value)}
                />
              </label>
            </div>

            <label className="form-field">
              <span>Short Description *</span>
              <input
                type="text"
                required
                maxLength={280}
                value={form.shortDescription}
                onChange={(e) => setField('shortDescription', e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Full Description</span>
              <textarea
                rows={4}
                value={form.fullDescription}
                onChange={(e) => setField('fullDescription', e.target.value)}
              />
            </label>

            <div className="form-section-box">
              <strong>Supported Platforms &amp; Visibility</strong>
              <div className="checkbox-row">
                {PLATFORMS.map((p) => (
                  <label key={p.slug} className="check-pill">
                    <input
                      type="checkbox"
                      checked={form.platforms.includes(p.name)}
                      onChange={() => togglePlatform(p.name)}
                    />
                    <span>{p.name}</span>
                  </label>
                ))}
              </div>
              <div className="checkbox-row">
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setField('isPublished', e.target.checked)}
                  />
                  <span>Published on Storefront</span>
                </label>
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setField('isFeatured', e.target.checked)}
                  />
                  <span>Featured Product</span>
                </label>
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={form.isTrending}
                    onChange={(e) => setField('isTrending', e.target.checked)}
                  />
                  <span>Trending Row</span>
                </label>
              </div>
            </div>

            <div className="form-grid-3">
              <label className="form-field">
                <span>Version</span>
                <input type="text" value={form.version} onChange={(e) => setField('version', e.target.value)} />
              </label>
              <label className="form-field">
                <span>Display File Size</span>
                <input type="text" value={form.fileSize} onChange={(e) => setField('fileSize', e.target.value)} />
              </label>
              <label className="form-field">
                <span>Release Date</span>
                <input type="text" value={form.releaseDate} onChange={(e) => setField('releaseDate', e.target.value)} />
              </label>
            </div>

            {/* Artwork Management */}
            <div className="form-section-box">
              <strong><ImageIcon size={16} /> Artwork Manager (Icon, Banner &amp; Screenshots)</strong>
              {!r2Configured && (
                <p className="muted-copy">
                  Cloudflare R2 is not configured — direct file upload requires R2 env vars, or you can paste relative `/assets/...` or HTTPS URLs.
                </p>
              )}
              <div className="form-grid-2">
                <div className="artwork-field">
                  <label className="form-field">
                    <span>Icon URL</span>
                    <input
                      type="text"
                      value={form.iconUrl}
                      onChange={(e) => setField('iconUrl', e.target.value)}
                      placeholder="/assets/icon.png or https://..."
                    />
                  </label>
                  <div className="artwork-preview-row">
                    {form.iconUrl && <img src={form.iconUrl} alt="Icon preview" className="art-thumb-icon" />}
                    <label className="btn btn-secondary btn-sm upload-btn-label">
                      {uploadingSlot === 'icon' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                      {uploadingSlot === 'icon' ? `Uploading ${uploadProgress}%` : 'Upload Icon'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => handleArtworkUpload(e, 'icon')} />
                    </label>
                  </div>
                </div>

                <div className="artwork-field">
                  <label className="form-field">
                    <span>Cover Banner URL</span>
                    <input
                      type="text"
                      value={form.bannerUrl}
                      onChange={(e) => setField('bannerUrl', e.target.value)}
                      placeholder="/assets/banner.svg or https://..."
                    />
                  </label>
                  <div className="artwork-preview-row">
                    {form.bannerUrl && <img src={form.bannerUrl} alt="Banner preview" className="art-thumb-banner" />}
                    <label className="btn btn-secondary btn-sm upload-btn-label">
                      {uploadingSlot === 'banner' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                      {uploadingSlot === 'banner' ? `Uploading ${uploadProgress}%` : 'Upload Banner'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => handleArtworkUpload(e, 'banner')} />
                    </label>
                  </div>
                </div>
              </div>

              <div className="screenshots-admin-block">
                <div className="screenshots-admin-head">
                  <span>Screenshots ({form.screenshots.length})</span>
                  <div className="screenshots-add-row">
                    <input
                      type="text"
                      placeholder="Paste screenshot URL..."
                      value={newShotUrl}
                      onChange={(e) => setNewShotUrl(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        if (!newShotUrl.trim()) return;
                        setForm((prev) => ({
                          ...prev,
                          screenshots: [...prev.screenshots, { url: newShotUrl.trim(), caption: '' }],
                        }));
                        setNewShotUrl('');
                      }}
                    >
                      <Plus size={14} /> Add URL
                    </button>
                    <label className="btn btn-secondary btn-sm upload-btn-label">
                      {uploadingSlot === 'screenshot' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                      Upload
                      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => handleArtworkUpload(e, 'screenshot')} />
                    </label>
                  </div>
                </div>

                {form.screenshots.length > 0 && (
                  <div className="admin-shots-grid">
                    {form.screenshots.map((s, idx) => (
                      <div key={`${s.url}-${idx}`} className="admin-shot-item">
                        <img src={s.url} alt={`Screenshot ${idx + 1}`} />
                        <button
                          type="button"
                          className="shot-remove-btn"
                          aria-label="Remove screenshot"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              screenshots: prev.screenshots.filter((_, i) => i !== idx),
                            }))
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* System Requirements */}
            <div className="form-grid-2">
              <div className="form-section-box">
                <strong>Minimum Requirements</strong>
                {['os', 'processor', 'memory', 'graphics', 'storage'].map((k) => (
                  <label key={k} className="form-field form-field-compact">
                    <span>{k.toUpperCase()}</span>
                    <input
                      type="text"
                      value={form.minRequirements[k] || ''}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          minRequirements: { ...prev.minRequirements, [k]: e.target.value },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="form-section-box">
                <strong>Recommended Requirements</strong>
                {['os', 'processor', 'memory', 'graphics', 'storage'].map((k) => (
                  <label key={k} className="form-field form-field-compact">
                    <span>{k.toUpperCase()}</span>
                    <input
                      type="text"
                      value={form.recRequirements[k] || ''}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          recRequirements: { ...prev.recRequirements, [k]: e.target.value },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Changelog */}
            <div className="form-section-box">
              <div className="screenshots-admin-head">
                <strong>Changelog Entries</strong>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      changelog: [{ version: form.version || '1.0.0', date: new Date().toISOString().slice(0, 10), notes: '' }, ...prev.changelog],
                    }))
                  }
                >
                  <Plus size={14} /> Add Entry
                </button>
              </div>
              {form.changelog.map((c, idx) => (
                <div key={idx} className="changelog-edit-row">
                  <input
                    type="text"
                    placeholder="Version"
                    value={c.version}
                    onChange={(e) => {
                      const next = [...form.changelog];
                      next[idx] = { ...next[idx], version: e.target.value };
                      setField('changelog', next);
                    }}
                  />
                  <input
                    type="text"
                    placeholder="YYYY-MM-DD"
                    value={c.date}
                    onChange={(e) => {
                      const next = [...form.changelog];
                      next[idx] = { ...next[idx], date: e.target.value };
                      setField('changelog', next);
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Release notes..."
                    value={c.notes}
                    onChange={(e) => {
                      const next = [...form.changelog];
                      next[idx] = { ...next[idx], notes: e.target.value };
                      setField('changelog', next);
                    }}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setField('changelog', form.changelog.filter((_, i) => i !== idx))}
                    aria-label="Delete changelog row"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
