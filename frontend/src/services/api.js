const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

let authToken = null;

export function setAuthToken(token) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

export function clearAuthToken() {
  authToken = null;
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = data?.error?.message || res.statusText || 'Request failed';
    throw new Error(msg);
  }

  return data;
}

export async function uploadMyKeys(publicKey, signingPublicKey) {
  return request('/api/users/me/keys', {
    method: 'PUT',
    body: JSON.stringify({ publicKey, signingPublicKey }),
  });
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body, fingerprint) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'X-Device-Fingerprint': fingerprint },
    }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  uploadMyKeys,
  getActiveUsers: () => request('/api/users/active'),
  getUserKeys: (userId) => request(`/api/users/${userId}/keys`),
  getMessages: (contactId, limit = 50) =>
    request(`/api/messages/${contactId}?limit=${limit}`),
  reportThreat: (body) => request('/api/threats/report', { method: 'POST', body: JSON.stringify(body) }),
};

/** Stable device fingerprint for unknown-device detection (contract §3). */
export function getDeviceFingerprint() {
  const stored = sessionStorage.getItem('sc_device_fp');
  if (stored) return stored;

  const raw = [
    navigator.userAgent,
    navigator.language,
    screen.width,
    screen.height,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  ].join('|');

  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  const fp = `fp_${Math.abs(hash).toString(16)}_${Date.now().toString(36)}`;
  sessionStorage.setItem('sc_device_fp', fp);
  return fp;
}
