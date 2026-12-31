import React, { useState } from 'react';
import {
  X,
  Upload,
  Plus,
  Trash2,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { adminApi } from '../utils/api.js';
import { CATEGORIES, PLATFORMS } from '../utils/catalog.js';

const EMPTY_FORM = {
  name: '',
  slug: '',
  productType: 'game',
  category: 'Action',
  genre: '',
  developer: 'Creovate Studio',
  shortDescription: '',
  fullDescription: '',
  platforms: ['Windows', 'Android'],
  iconUrl: '',
  bannerUrl: '',
  screenshots: [],
  version: '1.0.0',
  fileSize: 'TBA',
  releaseDate: 'Available',
  minRequirements: { os: '', processor: '', memory: '', graphics: '', storage: '' },
  recRequirements: { os: '', processor: '', memory: '', graphics: '', storage: '' },
  changelog: [],
  isPublished: true,
  isFeatured: false,
  isTrending: true,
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
  const [showAdvanced, setShowAdvanced] = useState(false);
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
    setError('');
    setUploadingSlot(slot);
    setUploadProgress(0);
    try {
      const uploaded = await adminApi.uploadImage(csrfToken, {
        file,
        slot,
        r2Configured,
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
      setError(err.message || 'Image upload failed');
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
      const desc = (form.fullDescription || form.shortDescription || '').trim();
      const shortDesc = (form.shortDescription || desc.slice(0, 260)).trim();
      const payload = {
        ...form,
        shortDescription: shortDesc,
        fullDescription: desc || shortDesc,
      };
      const res = isEdit
        ? await adminApi.updateProduct(csrfToken, { ...payload, id: product.id })
        : await adminApi.createProduct(csrfToken, payload);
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
            <p className="modal-sub">Enter Name, Description, Logo, and save — add game file/link right after.</p>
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

            {/* Core 4 Essentials */}
            <div className="form-grid-2">
              <label className="form-field">
                <span>Game / App Name *</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="e.g. The Abandoned Hospital"
                />
              </label>

              <label className="form-field">
                <span>Category *</span>
                <select value={form.category} onChange={(e) => setField('category', e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="form-field">
              <span>Description *</span>
              <textarea
                rows={3}
                required
                value={form.fullDescription || form.shortDescription}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    fullDescription: val,
                    shortDescription: val.slice(0, 260),
                  }));
                }}
                placeholder="Describe your game or app..."
              />
            </label>

            {/* Logo / Icon 1-Click Upload */}
            <div className="form-section-box">
              <strong><ImageIcon size={16} /> Game Logo / Icon</strong>
              <div className="artwork-preview-row">
                {form.iconUrl && <img src={form.iconUrl} alt="Logo preview" className="art-thumb-icon" />}
                <label className="btn btn-primary btn-sm upload-btn-label">
                  {uploadingSlot === 'icon' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                  {uploadingSlot === 'icon' ? `Uploading ${uploadProgress}%` : 'Upload Logo / Icon'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    hidden
                    onChange={(e) => handleArtworkUpload(e, 'icon')}
                  />
                </label>
                <input
                  type="text"
                  style={{ flex: 1, minWidth: 200 }}
                  value={form.iconUrl}
                  onChange={(e) => setField('iconUrl', e.target.value)}
                  placeholder="Or paste image URL (optional)"
                />
              </div>
            </div>

            <div className="form-section-box">
              <strong>Platforms &amp; Status</strong>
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
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setField('isPublished', e.target.checked)}
                  />
                  <span>Published</span>
                </label>
                <label className="check-pill">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setField('isFeatured', e.target.checked)}
                  />
                  <span>Featured</span>
                </label>
              </div>
            </div>

            {/* Optional Advanced Section */}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              {showAdvanced
                ? 'Hide Optional Details'
                : 'Optional Details (Banner, Screenshots, Requirements, Changelog)'}
            </button>

            {showAdvanced && (
              <>
                <div className="form-grid-3">
                  <label className="form-field">
                    <span>Listing Type</span>
                    <select value={form.productType} onChange={(e) => setField('productType', e.target.value)}>
                      <option value="game">Game</option>
                      <option value="app">App / Tool</option>
                    </select>
                  </label>
                  <label className="form-field">
                    <span>URL Slug (auto if blank)</span>
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(e) => setField('slug', e.target.value)}
                      placeholder="auto-generated"
                    />
                  </label>
                  <label className="form-field">
                    <span>Genre Subtitle</span>
                    <input
                      type="text"
                      value={form.genre}
                      onChange={(e) => setField('genre', e.target.value)}
                      placeholder="e.g. 3D Horror Escape"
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
                  <label className="form-field">
                    <span>Version</span>
                    <input type="text" value={form.version} onChange={(e) => setField('version', e.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>Release Date</span>
                    <input type="text" value={form.releaseDate} onChange={(e) => setField('releaseDate', e.target.value)} />
                  </label>
                </div>

                <label className="form-field">
                  <span>Short Card Summary (optional, auto-filled from description)</span>
                  <input
                    type="text"
                    maxLength={280}
                    value={form.shortDescription}
                    onChange={(e) => setField('shortDescription', e.target.value)}
                  />
                </label>

                <div className="form-section-box">
                  <strong>Cover Banner &amp; Screenshots</strong>
                  <div className="artwork-preview-row">
                    {form.bannerUrl && <img src={form.bannerUrl} alt="Banner preview" className="art-thumb-banner" />}
                    <label className="btn btn-secondary btn-sm upload-btn-label">
                      {uploadingSlot === 'banner' ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                      {uploadingSlot === 'banner' ? `Uploading ${uploadProgress}%` : 'Upload Banner'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => handleArtworkUpload(e, 'banner')} />
                    </label>
                    <input
                      type="text"
                      style={{ flex: 1, minWidth: 200 }}
                      value={form.bannerUrl}
                      onChange={(e) => setField('bannerUrl', e.target.value)}
                      placeholder="Banner URL (optional)"
                    />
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
              </>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Save & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
