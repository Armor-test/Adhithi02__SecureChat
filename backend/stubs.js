// backend/stubs.js — run with: node stubs.js
// Minimal stub server so teammates (B & C) can develop against hardcoded responses immediately.
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());

// ─── AUTH ────────────────────────────────────────────────────────────────────
app.post('/api/auth/register', (req, res) => res.json({
  token: 'stub_token_123',
  publicKey: 'stub_public_key',
  privateKey: 'stub_private_key',
  user: { id: 'user_1', username: req.body.username, email: req.body.email, role: 'user' },
}));

app.post('/api/auth/login', (req, res) => res.json({
  token: 'stub_token_123',
  refreshToken: 'stub_refresh_123',
  requiresMFA: false,
  unknownDevice: false,
  user: { id: 'user_1', username: 'stubuser', role: 'user' },
}));

app.post('/api/auth/verify-otp', (req, res) => res.json({
  token: 'stub_token_new',
  refreshToken: 'stub_refresh_new',
  verified: true,
  user: { id: 'user_1', username: 'stubuser', email: 'admin@securechat.local', role: 'admin' },
}));

app.post('/api/auth/refresh', (req, res) => res.json({
  token: 'stub_token_refreshed',
}));

app.post('/api/auth/logout', (req, res) => res.json({ success: true }));

// ─── USERS ───────────────────────────────────────────────────────────────────
app.get('/api/users/me', (req, res) => res.json({
  success: true,
  user: { id: 'user_1', username: 'stubuser', email: 'stub@test.local', role: 'admin' },
}));

app.get('/api/users/active', (req, res) => res.json({ users: [] }));

app.get('/api/users/:id/keys', (req, res) => res.json({
  userId: req.params.id,
  publicKey: 'stub_public_key',
}));

// ─── MESSAGES ────────────────────────────────────────────────────────────────
app.post('/api/messages', (req, res) => res.json({
  messageId: 'msg_stub_1',
  timestamp: new Date().toISOString(),
  nonceAccepted: true,
}));

app.get('/api/messages/:contactId', (req, res) => res.json({ messages: [] }));

// ─── THREATS ─────────────────────────────────────────────────────────────────
app.get('/api/threats/recent', (req, res) => res.json({ threats: [] }));

app.get('/api/threats/stats', (req, res) => res.json({
  total: 0,
  byType: {
    'brute-force': 0, 'replay-attack': 0, 'unknown-device': 0,
    'session-hijack': 0, 'mitm': 0, 'message-tamper': 0,
  },
  blocked: 0,
  last24h: 0,
}));

// ─── SIMULATE ────────────────────────────────────────────────────────────────
app.post('/api/simulate/:attackType', (req, res) => res.json({
  success: true,
  threat: {
    id: 'threat_stub_1',
    type: req.params.attackType,
    severity: 'high',
    sourceIp: '192.168.1.100',
    timestamp: new Date().toISOString(),
    blocked: true,
  },
}));

// ─── HEALTH ──────────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🔌 Stubs running on :${PORT}`));
