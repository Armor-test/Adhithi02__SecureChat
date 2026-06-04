import { loadAuthSession, clearAuthSession, persistAuthSession } from './sessionPersist.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

let authToken = null;
let refreshToken = null;

export function setAuthToken(token) {
  authToken = token;
}

export function setRefreshToken(token) {
  refreshToken = token;
}

export function getAuthToken() {
  return authToken;
}

export function clearAuthToken() {
  authToken = null;
  refreshToken = null;
  clearAuthSession();
}

/** Hydrate in-memory tokens from sessionStorage (call once on app boot). */
export function hydrateAuthFromStorage() {
  const saved = loadAuthSession();
  if (!saved) return null;
  authToken = saved.token;
  refreshToken = saved.refreshToken || null;
  return saved;
}

async function tryRefreshToken() {
  const rt = refreshToken || loadAuthSession()?.refreshToken;
  if (!rt) return false;

  const res = await fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: rt }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) return false;

  authToken = data.token;
  const saved = loadAuthSession();
  if (saved) {
    persistAuthSession({
      token: data.token,
      refreshToken: rt,
      user: saved.user,
      unknownDevice: saved.unknownDevice,
    });
  }
  return true;
}

async function request(path, options = {}, retried = false) {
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

  if (res.status === 401 && !retried && !path.includes('/auth/refresh')) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return request(path, options, true);
  }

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
  getMe: () => request('/api/users/me'),
  refresh: (body) => request('/api/auth/refresh', { method: 'POST', body: JSON.stringify(body) }),
  uploadMyKeys,
  getActiveUsers: () => request('/api/users/active'),
  getUserKeys: (userId) => request(`/api/users/${userId}/keys`),
  getMessages: (contactId, limit = 50) =>
    request(`/api/messages/${contactId}?limit=${limit}`),
  reportThreat: (body) => request('/api/threats/report', { method: 'POST', body: JSON.stringify(body) }),
  verifyOtp: (userId, otp) =>
    request('/api/auth/verify-otp', { method: 'POST', body: JSON.stringify({ userId, otp }) }),
  getRecentThreats: (limit = 50) => request(`/api/threats/recent?limit=${limit}`),
  getThreatStats: () => request('/api/threats/stats'),
  simulateAttack: (attackType) =>
    request(`/api/simulate/${attackType}`, { method: 'POST', body: JSON.stringify({}) }),
  simulateDemoAll: () =>
    request('/api/simulate/demo-all', { method: 'POST', body: JSON.stringify({}) }),
  demoLiveBruteForce: () =>
    request('/api/demo/live/brute-force', { method: 'POST', body: JSON.stringify({}) }),
  demoLiveUnknownDevice: () =>
    request('/api/demo/live/unknown-device', { method: 'POST', body: JSON.stringify({}) }),
  demoLiveSessionHijack: () =>
    request('/api/demo/live/session-hijack', { method: 'POST', body: JSON.stringify({}) }),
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
