import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  ExternalLink,
  Smartphone,
  Monitor,
  Globe,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { recordAnalytics } from '../utils/api.js';
import { recordDeviceDownload } from '../utils/catalog.js';

export default function DownloadModal({ product, build, onClose, onCompleted }) {
  const [phase, setPhase] = useState('ready'); // ready | downloading | completed | error
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!product || !build) return null;

  const isBrowser = build.releaseType === 'browser_game';
  const isMediaFire = build.releaseType === 'mediafire';
  const isDirectR2 = build.releaseType === 'r2_direct';

  const effectiveDownloadUrl =
    isDirectR2 && build.storageKey ? `/api/store?download=${build.id}` : build.downloadUrl;

  async function handleStartAction() {
    setErrorMsg('');

    recordAnalytics({
      productId: product.id,
      buildId: build.id,
      eventType: 'download',
      platform: build.platform,
    });
    recordDeviceDownload({
      slug: product.slug,
      name: product.name,
      platform: build.platform,
      version: build.version,
      releaseType: build.releaseType,
      fileName: build.fileName || `${product.slug}.${build.fileFormat || 'bin'}`,
    });
    if (onCompleted) onCompleted();

    if (isBrowser || isMediaFire) {
      window.open(build.downloadUrl, '_blank', 'noopener,noreferrer');
      setPhase('completed');
      return;
    }

    // Direct R2/S3 download with live stream progress when CORS allows, plus native fallback
    setPhase('downloading');
    setProgress(0);

    try {
      const response = await fetch(effectiveDownloadUrl, { mode: 'cors' });
      if (!response.ok) {
        throw new Error(`Download failed with status ${response.status}`);
      }

      const contentLength = Number(response.headers.get('content-length')) || build.fileSizeBytes || 0;
      const reader = response.body?.getReader();

      if (!reader) {
        triggerBrowserLink(effectiveDownloadUrl, build.fileName);
        setProgress(100);
        setPhase('completed');
        return;
      }

      const chunks = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        if (contentLength > 0) {
          setProgress(Math.min(100, Math.round((received / contentLength) * 100)));
        }
      }

      const blob = new Blob(chunks, {
        type: response.headers.get('content-type') || 'application/octet-stream',
      });
      const blobUrl = URL.createObjectURL(blob);
      triggerBrowserLink(blobUrl, build.fileName || `${product.slug}-${build.version}.${build.fileFormat}`);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      setProgress(100);
      setPhase('completed');
    } catch {
      // If cross-origin CORS headers block fetch streaming, fall back to direct browser download
      try {
        triggerBrowserLink(effectiveDownloadUrl, build.fileName);
        setProgress(100);
        setPhase('completed');
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to start download. Please check your connection and retry.');
        setPhase('error');
      }
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dl-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-row">
            {build.platform === 'Android' ? (
              <Smartphone size={20} />
            ) : build.platform === 'Windows' ? (
              <Monitor size={20} />
            ) : (
              <Globe size={20} />
            )}
            <div>
              <h2 id="dl-modal-title">
                {isBrowser ? `Play ${product.name}` : `Download ${product.name}`}
              </h2>
              <p className="modal-sub">
                {build.platform} · Version {build.version} {build.fileSize ? `· ${build.fileSize}` : ''}
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close download modal">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="download-meta-box">
            <div>
              <span>Release Type</span>
              <strong>
                {isBrowser
                  ? 'Browser Game (External Web App)'
                  : isMediaFire
                  ? 'MediaFire Verified Package'
                  : `Direct Studio Package (.${(build.fileFormat || 'bin').toUpperCase()})`}
              </strong>
            </div>
            {build.fileName && (
              <div>
                <span>File Name</span>
                <strong>{build.fileName}</strong>
              </div>
            )}
            {build.checksumSha256 && (
              <div>
                <span>SHA-256</span>
                <strong className="mono-truncate">{build.checksumSha256}</strong>
              </div>
            )}
          </div>

          {(isMediaFire || isBrowser) && (
            <div className="notice-banner notice-info">
              <ExternalLink size={18} />
              <div>
                <strong>External destination notice</strong>
                <p>
                  {isBrowser
                    ? 'This game opens in a new browser tab at its hosted web URL:'
                    : 'Large game packages are hosted on MediaFire. Clicking below opens the official MediaFire release page in a new tab:'}
                </p>
                <code className="url-preview">{build.downloadUrl}</code>
              </div>
            </div>
          )}

          {isDirectR2 && build.platform === 'Android' && (
            <div className="notice-banner notice-neutral">
              <ShieldCheck size={18} />
              <div>
                <strong>Android APK Installation Steps</strong>
                <ol className="guide-list">
                  <li>Download the signed `.apk` package to your Android device.</li>
                  <li>Open the downloaded file from your browser notifications or Files app.</li>
                  <li>If prompted, allow your browser/Files app to install unknown apps in Android Settings, then confirm installation in Android’s system package installer.</li>
                </ol>
              </div>
            </div>
          )}

          {isDirectR2 && build.platform === 'Windows' && (
            <div className="notice-banner notice-neutral">
              <ShieldCheck size={18} />
              <div>
                <strong>Windows Download &amp; Verification</strong>
                <ol className="guide-list">
                  <li>Save the `.{build.fileFormat || 'exe'}` package to your Downloads folder.</li>
                  <li>Creovate Store never auto-executes downloaded files. Run the installer manually or extract the `.zip` archive when ready.</li>
                  <li>Review standard Windows security prompts before launching.</li>
                </ol>
              </div>
            </div>
          )}

          {phase === 'downloading' && (
            <div className="progress-box">
              <div className="progress-label">
                <span>
                  <Loader2 size={15} className="spin" /> Downloading package...
                </span>
                <span>{progress > 0 ? `${progress}%` : 'Transferring'}</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${Math.max(progress, 8)}%` }} />
              </div>
            </div>
          )}

          {phase === 'completed' && (
            <div className="notice-banner notice-success">
              <CheckCircle2 size={18} />
              <div>
                <strong>{isBrowser ? 'Game launched in new tab' : 'Download initiated'}</strong>
                <p>
                  {isBrowser
                    ? 'Enjoy playing! You can return to Creovate Store at any time.'
                    : 'Your browser has started handling the file transfer. Recorded in your Device Library.'}
                </p>
              </div>
            </div>
          )}

          {phase === 'error' && (
            <div className="notice-banner notice-error">
              <AlertCircle size={18} />
              <div>
                <strong>Download failed</strong>
                <p>{errorMsg}</p>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={phase === 'downloading'}
            onClick={handleStartAction}
          >
            {isBrowser ? (
              <>
                <ExternalLink size={16} /> Open Browser Game
              </>
            ) : isMediaFire ? (
              <>
                <ExternalLink size={16} /> Continue to MediaFire
              </>
            ) : (
              <>
                <Download size={16} /> {phase === 'completed' ? 'Download Again' : 'Start Download'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function triggerBrowserLink(url, fileName) {
  const a = document.createElement('a');
  a.href = url;
  if (fileName) a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
