// dashboardService.js
// Reuses the existing api.js axios instance if available, falls back to fetch.

let apiInstance = null;

async function getApi() {
    if (apiInstance) return apiInstance;
    try {
        const mod = await import('./api.js');
        apiInstance = mod.default || mod.api || null;
    } catch {
        apiInstance = null;
    }
    return apiInstance;
}

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

async function authHeaders() {
    try {
        const mod = await import('./api.js');
        const token = mod.getAuthToken ? mod.getAuthToken() : localStorage.getItem('token');
        return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
        const token = localStorage.getItem('token');
        return token ? { Authorization: `Bearer ${token}` } : {};
    }
}

async function apiFetch(path, options = {}) {
    const api = await getApi();
    if (api && typeof api.get === 'function') {
        // axios instance
        const method = (options.method || 'GET').toLowerCase();
        const res = await api[method](path, options.body ? JSON.parse(options.body) : undefined);
        return res.data;
    }
    // plain fetch fallback
    const res = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(await authHeaders()),
            ...(options.headers || {}),
        },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

export async function getRecentThreats(limit = 50) {
    const data = await apiFetch(`/api/threats/recent?limit=${limit}`);
    // Normalize: support { success, threats } or direct array
    if (Array.isArray(data)) return data;
    if (data?.threats) return data.threats;
    return [];
}

export async function getThreatStats() {
    const data = await apiFetch('/api/threats/stats');
    if (data?.stats) return data.stats;
    if (data?.total !== undefined) return data;
    return { total: 0, byType: {}, blocked: 0, last24h: 0 };
}

export async function getActiveUsers() {
    const data = await apiFetch('/api/users/active');
    if (Array.isArray(data)) return data;
    if (data?.users) return data.users;
    return [];
}

export async function simulateAttack(attackType) {
    const data = await apiFetch(`/api/simulate/${attackType}`, {
        method: 'POST',
        body: JSON.stringify({}),
    });
    return data;
}