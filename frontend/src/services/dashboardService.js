import { api } from './api.js';

export async function getRecentThreats(limit = 50) {
  const data = await api.getRecentThreats(limit);
  if (Array.isArray(data)) return data;
  if (data?.threats) return data.threats;
  return [];
}

export async function getThreatStats() {
  const data = await api.getThreatStats();
  if (data?.stats) return data.stats;
  if (data?.total !== undefined) return data;
  return { total: 0, byType: {}, bySeverity: {}, blocked: 0, last24h: 0, timeline: [] };
}

export async function getActiveUsers() {
  const data = await api.getActiveUsers();
  const list = Array.isArray(data) ? data : data?.users || [];
  return list.map((u) => ({
    ...u,
    userId: u.userId || u.id,
    id: u.id || u.userId,
  }));
}

export async function simulateAttack(attackType) {
  return api.simulateAttack(attackType);
}

export async function simulateDemoAll() {
  return api.simulateDemoAll();
}
