import React, { useState } from 'react';
import {
  X,
  Upload,
  Link2,
  Globe,
  Trash2,
  Power,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { adminApi } from '../utils/api.js';

export default function BuildManagerModal({
  product,
  csrfToken,
  r2Configured,
  onClose,
  onChanged,
}) {
  const [releaseType, setReleaseType] = useState('mediafire'); // r2_direct | mediafire | browser_game
  const [platform, setPlatform] = useState('Android');
  const [fileFormat, setFileFormat] = useState('apk');
  const [version, setVersion] = useState('1.0.0');
  const [fileSize, setFileSize] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [storageKey, setStorageKey] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSizeBytes, setFileSizeBytes] = useState(null);
  const [checksumSha256, setChecksumSha256] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const builds = product?.builds || [];

  function handleReleaseTypeChange(nextType) {
    setReleaseType(nextType);
    setError('');
    setNotice('');
    if (nextType === 'browser_game') {
      setPlatform('Browser');
      setFileFormat('web');
    } else if (platform === 'Browser') {
      setPlatform('Android');
      setFileFormat('apk');
    }
  }

  function handlePlatformChange(nextPlat) {
    setPlatform(nextPlat);
    if (nextPlat === 'Android') setFileFormat('apk');
    if (nextPlat === 'Windows' && fileFormat === 'apk') setFileFormat('exe');
    if (nextPlat === 'Browser') setFileFormat('web');
  }

  async function handleR2FileSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setNotice('');
    if (!r2Configured) {
      setError('Cloudflare R2 is not configured on the server. Add R2_* environment variables to upload binaries.');
      return;
    }

    const lower = file.name.toLowerCase();
    const detectedFormat = lower.endsWith('.apk')
      ? 'apk'
      : lower.endsWith('.exe')
      ? 'exe'
      : lower.endsWith('.zip')
      ? 'zip'
      : null;

    if (!detectedFormat) {
      setError('Unsupported build file. Upload .apk (Android) or .exe / .zip (Windows).');
      return;
    }

    const targetPlatform = detectedFormat === 'apk' ? 'Android' : 'Windows';
    setPlatform(targetPlatform);
    setFileFormat(detectedFormat);
    setUploading(true);
    setUploadProgress(0);

    try {
      const uploaded = await adminApi.uploadFileToR2(csrfToken, {
        file,
        category: 'build',
        fileFormat: detectedFormat,
        onProgress: setUploadProgress,
      });
      setDownloadUrl(uploaded.publicUrl);
      setStorageKey(uploaded.storageKey);
      setFileName(uploaded.fileName);
      setFileSizeBytes(uploaded.sizeBytes);
      setFileSize(formatHumanBytes(uploaded.sizeBytes));
      setNotice(`Uploaded ${uploaded.fileName} to Cloudflare R2. Click "Save Build Release" below to attach it.`);
    } catch (err) {
      setError(err.message || 'R2 upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateBuild(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await adminApi.createBuild(csrfToken, {
        productId: product.id,
        platform,
        releaseType,
        fileFormat,
        version,
        fileSize,
        fileSizeBytes,
        fileName,
        downloadUrl,
        storageKey,
        checksumSha256,
        releaseNotes,
        isEnabled: true,
      });
      setDownloadUrl('');
      setStorageKey('');
      setFileName('');
      setFileSizeBytes(null);
      setChecksumSha256('');
      setReleaseNotes('');
      setNotice('Release build attached and published.');
      onChanged();
    } catch (err) {
      setError(err.message || 'Could not save build');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleBuild(b) {
    setError('');
    try {
      await adminApi.updateBuild(csrfToken, { id: b.id, isEnabled: !b.isEnabled });
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteBuild(b) {
    setError('');
    try {
      await adminApi.deleteBuild(csrfToken, b.id);
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="build-mgr-title"
      onClick={onClose}
    >
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="build-mgr-title">Builds &amp; Releases — {product.name}</h2>
            <p className="modal-sub">Attach Cloudflare R2 packages, MediaFire large builds, or Browser Game URLs</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close build manager">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body admin-form-scroll">
          {error && (
            <div className="notice-banner notice-error">
              <AlertCircle size={18} />
              <div><strong>Build action failed</strong><p>{error}</p></div>
            </div>
          )}
          {notice && (
            <div className="notice-banner notice-success">
              <CheckCircle2 size={18} />
              <div><strong>Success</strong><p>{notice}</p></div>
            </div>
          )}

          <div className="form-section-box">
            <strong>Existing Builds ({builds.length})</strong>
            {builds.length === 0 ? (
              <p className="muted-copy">
                No builds attached yet. Product download buttons remain disabled on the storefront until an enabled build is added.
              </p>
            ) : (
              <div className="builds-list">
                {builds.map((b) => (
                  <div key={b.id} className="build-row-card">
                    <div>
                      <div className="build-row-title">
                        <strong>{b.platform} · v{b.version}</strong>
                        <span className={`mini-status ${b.isEnabled ? 'live' : 'soon'}`}>
                          {b.isEnabled ? 'Enabled' : 'Disabled'}
                        </span>
                        <span className="badge-light">{b.releaseType}</span>
                      </div>
                      <p className="muted-copy">
                        {b.fileSize || 'Size TBA'} · <span className="mono-truncate">{b.downloadUrl}</span>
                      </p>
                    </div>
                    <div className="build-row-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleToggleBuild(b)}
                      >
                        <Power size={14} /> {b.isEnabled ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteBuild(b)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleCreateBuild} className="form-section-box">
            <strong>Add Release Build</strong>
            <div className="release-type-tabs">
              <button
                type="button"
                className={releaseType === 'r2_direct' ? 'tab-pill active' : 'tab-pill'}
                onClick={() => handleReleaseTypeChange('r2_direct')}
              >
                <Upload size={15} /> Direct R2 Upload (APK / EXE / ZIP)
              </button>
              <button
                type="button"
                className={releaseType === 'mediafire' ? 'tab-pill active' : 'tab-pill'}
                onClick={() => handleReleaseTypeChange('mediafire')}
              >
                <Link2 size={15} /> MediaFire Large Game URL
              </button>
              <button
                type="button"
                className={releaseType === 'browser_game' ? 'tab-pill active' : 'tab-pill'}
                onClick={() => handleReleaseTypeChange('browser_game')}
              >
                <Globe size={15} /> Browser Game URL
              </button>
            </div>

            {releaseType === 'r2_direct' && (
              <div className="r2-upload-drop">
                {!r2Configured ? (
                  <div className="notice-banner notice-info">
                    <AlertCircle size={18} />
                    <div>
                      <strong>Cloudflare R2 not configured</strong>
                      <p>
                        Set <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>, <code>R2_SECRET_ACCESS_KEY</code>, <code>R2_BUCKET_NAME</code>, and <code>R2_PUBLIC_URL</code> to enable direct binary uploads. You can still attach MediaFire or Browser Game URLs right now.
                      </p>
                    </div>
                  </div>
                ) : (
                  <label className="btn btn-secondary upload-btn-label">
                    {uploading ? <Loader2 size={16} className="spin" /> : <Upload size={16} />}
                    {uploading ? `Uploading to R2 (${uploadProgress}%)...` : 'Select .apk, .exe, or .zip file to upload'}
                    <input
                      type="file"
                      accept=".apk,.exe,.zip"
                      hidden
                      disabled={uploading}
                      onChange={handleR2FileSelect}
                    />
                  </label>
                )}
                {uploading && (
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${Math.max(uploadProgress, 5)}%` }} />
                  </div>
                )}
              </div>
            )}

            <div className="form-grid-3">
              <label className="form-field">
                <span>Platform</span>
                <select
                  value={platform}
                  disabled={releaseType === 'browser_game'}
                  onChange={(e) => handlePlatformChange(e.target.value)}
                >
                  <option value="Android">Android</option>
                  <option value="Windows">Windows</option>
                  {releaseType === 'browser_game' && <option value="Browser">Browser</option>}
                </select>
              </label>
              <label className="form-field">
                <span>Version *</span>
                <input type="text" required value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0.0" />
              </label>
              <label className="form-field">
                <span>File Size Label</span>
                <input
                  type="text"
                  value={fileSize}
                  onChange={(e) => setFileSize(e.target.value)}
                  placeholder={releaseType === 'browser_game' ? 'Web App' : 'e.g. 142 MB'}
                />
              </label>
            </div>

            <label className="form-field">
              <span>
                {releaseType === 'mediafire'
                  ? 'MediaFire Public File URL *'
                  : releaseType === 'browser_game'
                  ? 'Browser Game HTTPS URL *'
                  : 'Download URL (auto-filled after R2 upload) *'}
              </span>
              <input
                type="url"
                required
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(e.target.value)}
                placeholder={
                  releaseType === 'mediafire'
                    ? 'https://www.mediafire.com/file/abc123/game-setup.zip/file'
                    : releaseType === 'browser_game'
                    ? 'https://play.creovate.in.net/game'
                    : 'https://cdn.creovate.in.net/builds/...'
                }
              />
            </label>

            <div className="form-grid-2">
              <label className="form-field">
                <span>SHA-256 Checksum (optional)</span>
                <input
                  type="text"
                  value={checksumSha256}
                  onChange={(e) => setChecksumSha256(e.target.value)}
                  placeholder="Optional verification digest"
                />
              </label>
              <label className="form-field">
                <span>Release Notes (optional)</span>
                <input
                  type="text"
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  placeholder="Initial public release"
                />
              </label>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
              {saving ? 'Saving Build...' : 'Save Build Release'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function formatHumanBytes(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}
