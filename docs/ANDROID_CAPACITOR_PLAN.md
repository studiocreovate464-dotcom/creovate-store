# Creovate Store — Native Android Capacitor Architecture Plan

This document outlines the native Android wrapper architecture for **Creovate Store** using **Capacitor** (`com.creovate.store`), enabling the documented 8-step APK installation flow while fully respecting Android OS security and user consent.

## Target User Flow

1. User opens the **Creovate Store** Android app.
2. User browses and selects an Android game.
3. User taps **Install**.
4. Native downloader starts transferring the verified `.apk` from Cloudflare R2.
5. In-app UI shows live download progress and verification status.
6. Upon completion, the native plugin launches Android’s **system package installer**.
7. Android presents its required OS installation confirmation (and "Install unknown apps" permission prompt if not yet granted).
8. Once installed, the user opens the game normally from their launcher or Creovate Store.

> **Security Principle:** Creovate Store never bypasses Android OS installation consent or silent-install restrictions. All installations go through standard Android `PackageInstaller` / `ACTION_VIEW` intents.

## Capacitor Integration Points

### 1. Capacitor Project Configuration (`capacitor.config.json`)

```json
{
  "appId": "com.creovate.store",
  "appName": "Creovate Store",
  "webDir": "dist",
  "server": {
    "url": "https://creovate.in.net",
    "cleartext": false
  },
  "android": {
    "backgroundColor": "#0b1f3b",
    "allowMixedContent": false
  }
}
```

### 2. Android Manifest Permissions (`AndroidManifest.xml`)

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />

<application ...>
  <provider
    android:name="androidx.core.content.FileProvider"
    android:authorities="${applicationId}.fileprovider"
    android:exported="false"
    android:grantUriPermissions="true">
    <meta-data
      android:name="android.support.FILE_PROVIDER_PATHS"
      android:resource="@xml/file_paths" />
  </provider>
</application>
```

`res/xml/file_paths.xml`:

```xml
<paths>
  <external-files-path name="apk_downloads" path="Download/" />
</paths>
```

### 3. Custom Capacitor Plugin (`CreovateInstallerPlugin`)

Expose a clean bridge from `src/components/DownloadModal.jsx` when `window.Capacitor?.isNativePlatform()`:

- `downloadAndInstall({ url, fileName, sha256 })`:
  1. Uses Android `DownloadManager` (or OkHttp streaming) writing to `context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)`.
  2. Emits `downloadProgress` events (`{ bytesLoaded, bytesTotal, percent }`) to the React UI.
  3. Optionally verifies SHA-256 digest before launching installer.
  4. Checks `getPackageManager().canRequestPackageInstalls()` on Android 8.0+; if false, directs user to `Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES`.
  5. Wraps the downloaded APK in `FileProvider.getUriForFile(...)` and fires `Intent(Intent.ACTION_VIEW)` with `application/vnd.android.package-archive` and `FLAG_GRANT_READ_URI_PERMISSION`.
- `isPackageInstalled({ packageName })`: checks if a game is already installed so the button can display **Open Game** (`getLaunchIntentForPackage`).
