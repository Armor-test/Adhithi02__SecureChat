# SecureChat — Team Contract v1.0
> Last updated: 2025-05-31 | All changes must be announced in team chat before merging.

---

## 1. Project Overview

A military-grade secure communication platform with E2E encryption, real-time threat detection, and a live SIEM dashboard.

| Person | Owns | Modules |
|--------|------|---------|
| A | Backend | Auth, Threat Engine, Socket server, Redis/Mongo |
| B | Frontend Crypto + Chat | RSA/AES/ECDSA crypto, Chat UI, message flow |
| C | Frontend Dashboard | SIEM dashboard, Attack simulator panel |

---

## 2. Environment Variables

### Backend (`backend/.env`)
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/securechat
REDIS_URL=redis://localhost:6379
JWT_SECRET=changeme_secret_32chars_minimum
JWT_EXPIRES_IN=24h
REFRESH_SECRET=changeme_refresh_secret
EMAIL_USER=your@gmail.com
EMAIL_PASS=your_app_password
ADMIN_SEED_PASSWORD=Admin@1234
```

### Frontend (`frontend/.env`)
```
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

---

## 3. HTTP API Contract

### Base URL: `http://localhost:5000/api`

All protected routes require header:
```
Authorization: Bearer <jwt_token>
```
All requests/responses are `Content-Type: application/json`.

---

### AUTH ROUTES

#### `POST /api/auth/register`
**Request:**
```json
{
  "username": "string",
  "email": "string",
  "password": "string"
}
```
**Response `200`:**
```json
{
  "token": "string (JWT)",
  "publicKey": "string (PEM)",
  "privateKey": "string (PEM)",
  "user": {
    "id": "string",
    "username": "string",
    "email": "string",
    "role": "user | admin"
  }
}
```
> Server generates RSA keys and returns the private key once. The private key is never stored on the server.

---

#### `POST /api/auth/login`
**Request:**
```json
{
  "email": "string",
  "password": "string"
}
```
**Headers:**
```
X-Device-Fingerprint: string
```
**Response `200`:**
```json
{
  "token": "string (JWT)",
  "refreshToken": "string",
  "requiresMFA": false,
  "unknownDevice": true,
  "user": {
    "id": "string",
    "username": "string",
    "role": "user | admin"
  }
}
```
> If `unknownDevice: true`, B shows a warning banner. Server also emits `security:unknown-device`.

---

#### `POST /api/auth/verify-otp`
**Request:**
```json
{
  "userId": "string",
  "otp": "string (6 digits)"
}
```
**Response `200`:**
```json
{
  "token": "string (JWT)",
  "verified": true
}
```

---

#### `POST /api/auth/refresh`
**Request:**
```json
{
  "refreshToken": "string"
}
```
**Response `200`:**
```json
{
  "token": "string (new JWT)"
}
```
> Refresh token must match the token stored in Redis for the user.

---

#### `POST /api/auth/logout`
**Protected.** No body.
**Response `200`:**
```json
{ "success": true }
```

---

### USER ROUTES

#### `GET /api/users/active`
**Protected.**
**Response `200`:**
```json
{
  "users": [
    {
      "id": "string",
      "username": "string",
      "sessionId": "string",
      "connectedAt": "ISO8601",
      "keyFingerprint": "string (first 16 chars of SHA-256 of publicKey)"
    }
  ]
}
```

---

#### `GET /api/users/:id/keys`
**Protected.**
**Response `200`:**
```json
{
  "userId": "string",
  "publicKey": "string (PEM)"
}
```
> B calls this to get a contact's public keys before sending a message.

---

### MESSAGE ROUTES

#### `POST /api/messages`
**Protected.**
**Request:**
```json
{
  "to": "string (userId)",
  "ciphertext": "string (base64)",
  "iv": "string (base64)",
  "encryptedAESKey": "string (base64)",
  "signature": "string (base64)",
  "nonce": "string (hex, 32 chars)"
}
```
**Response `200`:**
```json
{
  "messageId": "string",
  "timestamp": "ISO8601",
  "nonceAccepted": true
}
```
> A checks nonce against Redis. If duplicate: `nonceAccepted: false`, logs replay attack.

---

#### `GET /api/messages/:contactId?limit=50`
**Protected.**
**Response `200`:**
```json
{
  "messages": [
    {
      "id": "string",
      "from": "string (userId)",
      "to": "string (userId)",
      "ciphertext": "string",
      "iv": "string",
      "encryptedAESKey": "string",
      "signature": "string",
      "nonce": "string",
      "timestamp": "ISO8601"
    }
  ]
}
```

---

### THREAT ROUTES

#### `GET /api/threats/recent?limit=50`
**Protected.**
**Response `200`:**
```json
{
  "threats": [
    {
      "id": "string",
      "type": "brute-force | replay-attack | unknown-device | session-hijack | mitm | message-tamper | login-attempt",
      "severity": "low | medium | high | critical",
      "sourceIp": "string",
      "userId": "string | null",
      "metadata": {},
      "timestamp": "ISO8601",
      "blocked": true
    }
  ]
}
```

---

#### `GET /api/threats/stats`
**Protected.**
**Response `200`:**
```json
{
  "total": 0,
  "byType": {
    "brute-force": 0,
    "replay-attack": 0,
    "unknown-device": 0,
    "session-hijack": 0,
    "mitm": 0,
    "message-tamper": 0,
    "login-attempt": 0
  },
  "blocked": 0,
  "last24h": 0
}
```

---

### SIMULATE ROUTES

#### `POST /api/simulate/:attackType`
`attackType`: `mitm | replay | bruteforce | tamper`
**Protected.**
**Response `200`:**
```json
{
  "success": true,
  "threat": {
    "id": "string",
    "type": "string",
    "severity": "string",
    "sourceIp": "string",
    "timestamp": "ISO8601",
    "blocked": true
  }
}
```

---

## 4. Socket.io Event Contract

### Connection
```js
const socket = io("http://localhost:5000", {
  auth: { token: "<JWT>" }
});
```
> Server validates JWT on handshake. Invalid token triggers `connect_error`.

---

### Events: Server → Client

| Event | Payload | Who listens |
|-------|---------|-------------|
| `threat:detected` | ThreatPayload | B (toast), C (dashboard feed) |
| `message:new` | MessagePayload | B (chat) |
| `user:connected` | `{ userId, username, connectedAt }` | C (active users) |
| `user:disconnected` | `{ userId, username }` | C (active users) |
| `message:sent` | `{ from, to, timestamp }` | C (packet log) |
| `security:unknown-device` | `{ userId, fingerprint }` | B (warning banner) |

---

### Events: Client → Server

| Event | Payload | Who emits |
|-------|---------|-----------|
| `message:send` | MessageSendPayload | B (on send) |
| `admin:join` | `{}` | C (on dashboard load) |

---

### Payload Shapes

**ThreatPayload:**
```json
{
  "id": "string",
  "type": "brute-force | replay-attack | unknown-device | session-hijack | mitm | message-tamper | login-attempt",
  "severity": "low | medium | high | critical",
  "sourceIp": "string",
  "userId": "string | null",
  "timestamp": "ISO8601",
  "blocked": true,
  "metadata": {}
}
```

**MessagePayload (server to B):**
```json
{
  "id": "string",
  "from": "string (userId)",
  "ciphertext": "string (base64)",
  "iv": "string (base64)",
  "encryptedAESKey": "string (base64)",
  "signature": "string (base64)",
  "nonce": "string",
  "timestamp": "ISO8601"
}
```

**MessageSendPayload (B to server):**
```json
{
  "to": "string (userId)",
  "ciphertext": "string (base64)",
  "iv": "string (base64)",
  "encryptedAESKey": "string (base64)",
  "signature": "string (base64)",
  "nonce": "string (hex, 32 chars)"
}
```

---

## 5. MongoDB Schema Summary

### User
```
_id, username, email, passwordHash, role (user|admin),
salt (string), publicKey (string),
devices: [{ fingerprint, userAgent, lastSeen, trusted }],
totpSecret (string), createdAt
```

### Message
```
_id, from (ref User), to (ref User),
ciphertext, iv, encryptedAESKey, signature, nonce,
timestamp, createdAt
```

### ThreatLog
```
_id, type, severity, sourceIp, userId (ref User, nullable),
metadata (Mixed), timestamp, blocked (bool), createdAt
```

---

## 6. Redis Key Schema

| Key pattern | Type | TTL | Purpose |
|-------------|------|-----|---------|
| `session:{userId}` | string | 24h | Active JWT session |
| `session-ip:{userId}` | string | 24h | IP bound to session (hijack detection) |
| `fails:{ip}` | integer | 300s | Failed login counter (brute force) |
| `nonce:{nonce}` | string | 60s | Seen nonces (replay detection) |
| `ratelimit:{ip}` | integer | 60s | Request rate limiter |
| `refresh:{userId}` | string | 7d | Refresh token store |

---

## 7. Cryptography Standards

| Algorithm | Usage | Key size |
|-----------|-------|----------|
| RSA-OAEP + SHA-256 | Encrypt AES session key | 2048-bit |
| AES-GCM | Encrypt message body | 256-bit, 12-byte IV |
| RSA-PSS + SHA-256 | Sign messages | 2048-bit |
| bcrypt | Password hashing | saltRounds: 12 |
| SHA-256 (HMAC) | Message integrity on server | — |

> RSA key generation happens server-side during registration. The private key is returned once and never stored.

---

## 8. HTTP Error Format

All errors follow this shape:
```json
{
  "error": {
    "code": "AUTH_INVALID_CREDENTIALS",
    "message": "Invalid email or password.",
    "status": 401
  }
}
```

**Standard error codes:**

| Code | Status | Meaning |
|------|--------|---------|
| `AUTH_INVALID_CREDENTIALS` | 401 | Wrong email/password |
| `AUTH_TOKEN_EXPIRED` | 401 | JWT expired |
| `AUTH_UNAUTHORIZED` | 403 | Missing/invalid token |
| `REPLAY_ATTACK_DETECTED` | 400 | Duplicate nonce |
| `RATE_LIMITED` | 429 | Too many requests |
| `NOT_FOUND` | 404 | Resource not found |
| `SERVER_ERROR` | 500 | Internal error |

---

## 9. Rooms & Admin Access

- All authenticated users join room: `user:{userId}`
- Admin users also join: `admin`
- C's dashboard emits `admin:join` on load to subscribe to the admin room
- Threat events are broadcast to `admin` room only
- Messages are sent to `user:{recipientId}` room

---

## 10. Rate Limits

| Route | Limit |
|-------|-------|
| `POST /api/auth/login` | 10 req / 15 min per IP |
| `POST /api/auth/register` | 5 req / hour per IP |
| `POST /api/messages` | 60 req / min per user |
| `POST /api/simulate/*` | 20 req / min per user |

---

## 11. Threat Detection Rules (Person A implements)

| Threat | Trigger | Redis key | Severity | Blocked |
|--------|---------|-----------|----------|---------|
| Brute Force | >5 failed logins from same IP in 5 min | `fails:{ip}` TTL 300s | medium | true |
| Replay Attack | Same nonce seen twice within 60s | `nonce:{nonce}` TTL 60s | high | true |
| Unknown Device | Fingerprint not in user's `devices[]` | DB check | medium | false |
| Session Hijack | JWT used from different IP than login IP | `session-ip:{userId}` | critical | true |
| Login Attempt | Any login attempt (success/failure) | N/A | low | false |

---

## 12. Stub Strategy (Day 1 unblocking)

Person A's **first commit** must include `backend/stubs.js` — a minimal Express app with hardcoded responses for every endpoint B and C need immediately.

```js
// backend/stubs.js — run with: node stubs.js
const express = require('express');
const app = express();
app.use(express.json());

app.post('/api/auth/register', (req, res) => res.json({
  token: 'stub_token_123',
  publicKey: 'stub_public_key',
  privateKey: 'stub_private_key',
  user: { id: 'user_1', username: req.body.username, email: req.body.email, role: 'user' }
}));

app.post('/api/auth/login', (req, res) => res.json({
  token: 'stub_token_123',
  refreshToken: 'stub_refresh_123',
  requiresMFA: false,
  unknownDevice: false,
  user: { id: 'user_1', username: 'stubuser', role: 'user' }
}));

app.get('/api/users/active', (req, res) => res.json({ users: [] }));
app.get('/api/users/:id/keys', (req, res) => res.json({
  userId: req.params.id,
  publicKey: 'stub_public_key'
}));
app.get('/api/threats/recent', (req, res) => res.json({ threats: [] }));
app.get('/api/threats/stats', (req, res) => res.json({
  total: 0, byType: {}, blocked: 0, last24h: 0
}));

app.listen(5000, () => console.log('Stubs running on :5000'));
```

---

## 13. Folder Structure

```
securechat/
├── CONTRACT.md
├── backend/
│   ├── index.js
│   ├── stubs.js
│   ├── .env.example
│   ├── models/
│   │   ├── User.js
│   │   ├── Message.js
│   │   └── ThreatLog.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── messages.js
│   │   ├── threats.js
│   │   ├── users.js
│   │   └── simulate.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── rateLimiter.js
│   ├── services/
│   │   └── threatEngine.js
│   └── sockets/
│       └── index.js
└── frontend/
    ├── .env.example
    └── src/
        ├── pages/
        ├── components/
        ├── crypto/
        └── services/
```

---

## 14. Change Log

| Date | Person | Change |
|------|--------|--------|
| 2025-05-31 | A | Initial contract created |

> **Rule:** Any change to a socket event name, HTTP endpoint path, or payload shape requires updating this file AND notifying the team before pushing. No silent breaking changes.