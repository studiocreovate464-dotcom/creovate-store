async function parseResponse(res) {
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { ok: false, error: `Unexpected server response (${res.status})` };
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function fetchStoreData() {
  const res = await fetch('/api/store', { headers: { Accept: 'application/json' } });
  return parseResponse(res);
}

export async function fetchProductBySlug(slug) {
  const res = await fetch(`/api/store?slug=${encodeURIComponent(slug)}`, {
    headers: { Accept: 'application/json' },
  });
  return parseResponse(res);
}

export async function recordAnalytics({ productId, buildId = null, eventType, platform = '' }) {
  try {
    await fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, buildId, eventType, platform }),
      keepalive: true,
    });
  } catch {
    // Non-blocking telemetry
  }
}

function adminHeaders(csrfToken, extra = {}) {
  const headers = { Accept: 'application/json', ...extra };
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  return headers;
}

export const adminApi = {
  async getSession() {
    const res = await fetch('/api/admin/auth', { credentials: 'include' });
    return parseResponse(res);
  },

  async login(username, password) {
    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    return parseResponse(res);
  },

  async logout(csrfToken) {
    const res = await fetch('/api/admin/auth', {
      method: 'DELETE',
      credentials: 'include',
      headers: adminHeaders(csrfToken),
    });
    return parseResponse(res);
  },

  async getProducts(csrfToken) {
    const res = await fetch('/api/admin/products', {
      credentials: 'include',
      headers: adminHeaders(csrfToken),
    });
    return parseResponse(res);
  },

  async createProduct(csrfToken, payload) {
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      credentials: 'include',
      headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async updateProduct(csrfToken, payload) {
    const res = await fetch('/api/admin/products', {
      method: 'PUT',
      credentials: 'include',
      headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async deleteProduct(csrfToken, id) {
    const res = await fetch(`/api/admin/products?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: adminHeaders(csrfToken),
    });
    return parseResponse(res);
  },

  async createBuild(csrfToken, payload) {
    const res = await fetch('/api/admin/builds', {
      method: 'POST',
      credentials: 'include',
      headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async updateBuild(csrfToken, payload) {
    const res = await fetch('/api/admin/builds', {
      method: 'PUT',
      credentials: 'include',
      headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async deleteBuild(csrfToken, id) {
    const res = await fetch(`/api/admin/builds?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: adminHeaders(csrfToken),
    });
    return parseResponse(res);
  },

  async getSettings(csrfToken) {
    const res = await fetch('/api/admin/settings', {
      credentials: 'include',
      headers: adminHeaders(csrfToken),
    });
    return parseResponse(res);
  },

  async updateSettings(csrfToken, payload) {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      credentials: 'include',
      headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async getAnalytics(csrfToken) {
    const res = await fetch('/api/admin/analytics', {
      credentials: 'include',
      headers: adminHeaders(csrfToken),
    });
    return parseResponse(res);
  },

  async uploadFileToR2(csrfToken, { file, category, slot = 'general', fileFormat = '', onProgress }) {
    const MULTIPART_THRESHOLD = 20 * 1024 * 1024; // 20 MB
    const CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB per part

    if (file.size <= MULTIPART_THRESHOLD) {
      const presignRes = await fetch('/api/admin/uploads', {
        method: 'POST',
        credentials: 'include',
        headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'presign_put',
          category,
          slot,
          fileFormat,
          fileName: file.name,
          contentType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
        }),
      });
      const signed = await parseResponse(presignRes);

      await uploadWithXhr(signed.uploadUrl, file, file.type || 'application/octet-stream', onProgress);
      return {
        publicUrl: signed.publicUrl,
        storageKey: signed.storageKey,
        fileName: file.name,
        sizeBytes: file.size,
      };
    }

    // Large file multipart R2 upload
    const initRes = await fetch('/api/admin/uploads', {
      method: 'POST',
      credentials: 'include',
      headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        action: 'multipart_init',
        category,
        slot,
        fileFormat,
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      }),
    });
    const init = await parseResponse(initRes);

    const totalParts = Math.ceil(file.size / CHUNK_SIZE);
    const completedParts = [];

    try {
      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        const start = (partNumber - 1) * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, file.size);
        const chunk = file.slice(start, end);

        const partUrlRes = await fetch('/api/admin/uploads', {
          method: 'POST',
          credentials: 'include',
          headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            action: 'multipart_part',
            storageKey: init.storageKey,
            uploadId: init.uploadId,
            partNumber,
          }),
        });
        const partSigned = await parseResponse(partUrlRes);

        const etag = await uploadWithXhr(
          partSigned.uploadUrl,
          chunk,
          'application/octet-stream',
          (loadedChunk) => {
            if (onProgress) {
              const overall = Math.min(100, Math.round(((start + loadedChunk) / file.size) * 100));
              onProgress(overall);
            }
          }
        );

        completedParts.push({ partNumber, eTag: etag });
      }

      const completeRes = await fetch('/api/admin/uploads', {
        method: 'POST',
        credentials: 'include',
        headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'multipart_complete',
          storageKey: init.storageKey,
          uploadId: init.uploadId,
          parts: completedParts,
        }),
      });
      const completed = await parseResponse(completeRes);
      if (onProgress) onProgress(100);
      return {
        publicUrl: completed.publicUrl,
        storageKey: completed.storageKey,
        fileName: file.name,
        sizeBytes: file.size,
      };
    } catch (err) {
      await fetch('/api/admin/uploads', {
        method: 'POST',
        credentials: 'include',
        headers: adminHeaders(csrfToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action: 'multipart_abort',
          storageKey: init.storageKey,
          uploadId: init.uploadId,
        }),
      }).catch(() => {});
      throw err;
    }
  },
};

function uploadWithXhr(url, blob, contentType, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    if (contentType) {
      xhr.setRequestHeader('Content-Type', contentType);
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader('ETag') || xhr.getResponseHeader('etag') || '';
        resolve(etag.replace(/"/g, '') || 'uploaded');
      } else {
        reject(new Error(`Storage upload failed with HTTP ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during R2 upload (check R2 bucket CORS configuration)'));
    xhr.send(blob);
  });
}
