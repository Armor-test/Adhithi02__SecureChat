# SecureChat Backend — Complete Integration and Handoff Guide

Welcome to the SecureChat backend. This project implements a military-grade secure communication platform backend with E2E encryption support, real-time threat detection, and live Socket.io events. 

This guide outlines exactly what has been completed, how to set up and run the environment, how to utilize the automated test suite, and how Person B and Person C can seamlessly plug in their modules.

---

## 1. Completed Modules and Implementation Status

### Module 1: Secure Authentication (Complete)
* **`models/User.js`**: Defines the user schema, storing lowercase unique emails, salt, password hashes, RSA-OAEP 2048-bit public keys, Speakeasy TOTP secrets, and device fingerprint details.
* **`routes/auth.js`**:
  * `POST /api/auth/register`: Secure password hashing (`bcryptjs` with 12 salt rounds), automatic cryptographically strong RSA key pair generation on the server, saving the public key, and returning the private key to the client exactly once.
  * `POST /api/auth/login`: Verifies credentials, records login attempts in `ThreatLog`, tracks device fingerprints, alerts on unknown device usage, and returns JWT tokens (valid 24h) and long-term refresh tokens.
  * `POST /api/auth/verify-otp`: Verification of TOTP codes via Speakeasy for multi-factor authentication.
  * `POST /api/auth/logout`: Gracefully clears user sessions and refresh tokens in Redis.
* **`middleware/auth.js`**: Extracts Bearer JWT credentials, queries MongoDB for user records, and dynamically validates sessions. Includes real-time session hijack validation.

### Module 2: Threat Detection Engine (Complete)
* **`models/ThreatLog.js`**: Schema for threat alerts, capturing threat categories, severity parameters, offending IP addresses, user association, custom metadata payloads, and block status.
* **`services/threatEngine.js`**:
  * **Brute-Force Protection**: Employs Redis `fails:{ip}` counters (300s TTL). Blocks IP addresses after 5 consecutive failed logins and raises a medium threat level alert.
  * **Replay Attack Prevention**: Deduplicates message nonces using Redis `nonce:{nonce}` keys (60s TTL). Duplicate requests are instantly blocked (`blocked: true`) and trigger a high severity alert.
  * **Session Hijacking Guard**: Binds user sessions to their login IP addresses via Redis `session-ip:{userId}` (24h TTL). Subsequent calls from different IPs trigger a critical threat alarm and deny access.
  * **Unknown Device Warning**: Cross-references device fingerprints against known devices during login and broadcasts alerts.

### Module 3: Sockets and Shared Contracts (Complete)
* **`sockets/index.js`**: Configures the Socket.io WebSocket server, validates JWT tokens during the connection handshake, tracks active user sessions, joins personal communication rooms (`user:{userId}`), and manages the administrative channel (`admin`).
* **`routes/simulate.js`**: Admin SOC simulation — all 6 attack types plus `POST /api/simulate/demo-all`.
* **`routes/demo.js`**: Authenticated live demos from Chat (brute force, unknown device, session hijack).
* **`services/geolocation.js`**: IP lookup + GPS socket updates for the session map.

---

## 2. Prerequisites and Installation

To run the full production backend server locally, you will need to install and run the following services on your system:

### 1. MongoDB Database
* **Cloud Option**: Create a free database on MongoDB Atlas and update your environment connection string.

### 2. Redis Cache Store
* **Windows Option**: Install Memurai (a native Windows Redis port) or run Redis inside a WSL2 (Windows Subsystem for Linux) instance.
* Ensure Redis is listening on the default port `6379`.

### 3. Dependency Installation
Navigate to your backend directory and install all required Node.js package dependencies:
```bash
cd backend
npm install
```

### 4. Environment File (`.env`)
Create a copy of `.env.example` named `.env` inside the `backend/` folder and populate the fields. (A default `.env` is already configured for local testing):
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/securechat
REDIS_URL=redis://localhost:6379
JWT_SECRET=wt5rbxKvChebg3aC7B44B81HJ9yMCJrk7/CSm3Li4tE=
JWT_EXPIRES_IN=24h
REFRESH_SECRET=tBFWBPIKdOHoV8a2QdWYI2iU1/rcJ1DIpPzaKFtGCRU=
ADMIN_SEED_PASSWORD=Admin@1234
```

---

## 3. How to Run the Servers

You have three starting configurations inside `backend/package.json`:

### Option A: Running the Production Backend (Recommended)
This runs the full Express/Socket.io backend connecting directly to your MongoDB and Redis database models.
```bash
npm start
```
*On first startup, this will automatically seed the initial admin user: `admin@securechat.local` with password `Admin@1234`.*

### Option B: Running in Developer Mode (Hot Reload)
Runs the production server with file system watches (via `nodemon`), automatically refreshing the server when source code changes are detected:
```bash
npm run dev
```

### Option C: Running the Stub Server (Mock Mode)
If you want to quickly test the frontend without spinning up MongoDB or Redis databases, run the lightweight stub server:
```bash
npm run stubs
```
*This starts a mock server on port `5000` with hardcoded compliant JSON payloads matching the contract.*

---

## 4. Automated Testing and Validation

We have built an automated integration test suite (`test_endpoints.js`) that executes 11 test stages checking the complete API lifecycle. 

To validate that your backend environment is running perfectly:
1. Ensure your server is running (`npm start` or `npm run stubs` in one terminal window).
2. Open another terminal window inside `backend/` and execute:
   ```bash
   node test_endpoints.js
   ```

The script will register a dummy user, log in, query active lists, request public keys, relay an E2E message, fetch message logs, simulate a MitM network attack, verify statistical threat updates, and log out, logging all JSON payloads to the console.

---

## 5. Moving Forward: Teammate Integration Guide

### Person B: Crypto Layer and Chat UI Integration

Your React application will interact with the backend using the following flows:

1. **Authentication and Keys**:
   * During **Registration** (`POST /api/auth/register`), you will receive the `{ token, privateKey, publicKey, user }` payload. Save the `privateKey` PEM string **ONLY in application memory** (state/context). **NEVER write the private key to localStorage or cookies.**
   * Before sending a message to a recipient, retrieve their PEM public key from `GET /api/users/:id/keys` so you can encrypt the session AES key.

2. **WebSocket Handshake**:
   * Connect to the socket server at `http://localhost:5000` and pass the user's JWT token in the handshake authentication block:
     ```javascript
     const socket = io("http://localhost:5000", {
       auth: { token: localStorage.getItem("token") }
     });
     ```

3. **Message Relay Protocol**:
   * To send a message, emit `message:send` with the E2E encrypted structure:
     ```javascript
     socket.emit('message:send', {
       to: "recipient_user_id",
       ciphertext: "base64_aes_gcm_ciphertext",
       iv: "base64_12_byte_iv",
       encryptedAESKey: "base64_rsa_encrypted_aes_session_key",
       signature: "base64_ecdsa_signature",
       nonce: "random_hex_string_32_chars"
     });
     ```
   * To receive messages, listen to `'message:new'`. Use your in-memory RSA private key to decrypt the `encryptedAESKey`, decrypt the `ciphertext` using the AES key, and verify the `signature` using the sender's public key. If verification fails, raise a toast alert!

---

### Person C: SOC Dashboard and Attack Simulator Integration

Your dashboard and simulator panel will consume endpoints and live websocket sockets as follows:

1. **WS Live Event Listeners (Admin Room)**:
   * To subscribe to the administrative threat logs and traffic dashboard feed, emit `'admin:join'` right after the socket connects.
   * Listen to the following live updates:
     * `threat:detected`: Receives a payload containing `{ id, type, severity, sourceIp, userId, timestamp, blocked }`. Slide this into your `ThreatFeed` with Framer Motion and update your `SYSTEM SECURE` header status.
     * `user:connected`, `user:geo-updated` & `user:disconnected`: Session map and active user list.
     * `packet:logged`: Encrypted traffic preview for `PacketLog` (ciphertext/nonce previews — no plaintext).

2. **HTTP Data Polling**:
   * **Threat Chart**: Fetch history and poll stats from `GET /api/threats/stats` to update your live Recharts dashboard.
   * **Threat History Grid**: Pull recent threat alerts from `GET /api/threats/recent?limit=50`.
   * **User Inventory**: Extract online active details from `GET /api/users/active` to map active encryption fingerprints.

3. **Attack Simulator Integration**:
   * SOC lab: `POST /api/simulate/:attackType` — `mitm`, `replay`, `tamper`, `bruteforce`, `unknown-device`, `session-hijack`.
   * Batch demo: `POST /api/simulate/demo-all` (admin).
   * Chat live lab: `POST /api/demo/live/brute-force`, `unknown-device`, `session-hijack` plus socket replay/tamper/MITM from the client.
   * See **[DEMO.md](./DEMO.md)** for the viva walkthrough and **[PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)** for file layout.

---

Every component of this backend has been developed modularly and thoroughly validated. Use `npm run dev` (backend + frontend) with MongoDB and Redis for the full demo.
