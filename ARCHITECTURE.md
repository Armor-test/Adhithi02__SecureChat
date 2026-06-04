# SecureChat System Architecture

## Overview
SecureChat is a research-grade, end-to-end encrypted real-time communication system augmented with a built-in Security Operations Center (SOC) dashboard. The system guarantees cryptographic confidentiality, message integrity, and sender authenticity while actively monitoring and mitigating network-level threats.

## Components

### 1. Client-Side Cryptographic Engine
- **Symmetric Encryption**: AES-256-GCM is used for encrypting the message payloads, ensuring confidentiality and authenticity. A unique 12-byte IV is generated per message.
- **Asymmetric Key Wrapping**: RSA-OAEP (2048-bit) is used to securely exchange the AES symmetric key.
- **Digital Signatures**: ECDSA (P-256) is used for signing the plaintext message prior to encryption, ensuring non-repudiation and integrity.
- **Key Storage**: Keys are securely stored in the browser's `sessionStorage` or `localStorage` via the Web Crypto API, ensuring private keys never leave the client device.

### 2. Node.js / Express Backend (The Relay)
- **Zero-Knowledge Architecture**: The backend acts as a blind relay. It routes ciphertext but possesses no cryptographic capability to read messages.
- **Authentication**: JWT-based authentication with MFA (TOTP via Email) ensures secure session generation.
- **Socket.io**: Real-time bidirectional communication handles live message routing and live SOC event emission.

### 3. Threat Detection Engine
- **Replay Protection**: Prevents duplicate message IDs or nonces from being processed.
- **Brute Force Mitigation**: Tracks failed login attempts and rate-limits offending IPs.
- **Tamper Detection**: Clients verify ECDSA signatures and report failures to the backend API (`/api/threats/report`).
- **Session Hijacking & Unknown Device**: Device fingerprints and IP heuristics monitor for anomalous login activity.

### 4. SOC Dashboard (admin)
- **Tabs**: Overview (session map), Threats (charts + scrollable alert feed), Traffic (packet log + tracer), Security lab (attack simulation).
- **Real-time events**: `threat:detected`, `user:connected` / `user:geo-updated` / `user:disconnected`, `packet:logged`.
- **Session map**: GPS (browser) or IP geolocation via `session:geo` and `services/geolocation.js`.
- **Attack demos**: Admin `POST /api/simulate/:type` and `POST /api/simulate/demo-all`; live chat demos via `POST /api/demo/live/*` and real socket traffic.

### 5. Chat client
- **Live attack lab**: Replay, tamper, MITM, brute force, unknown device, session hijack (real engine / wire, not SOC-only stubs).
- **Classification levels** embedded in encrypted payload; trust % and key-verify QR for fingerprints.

## Cryptographic Pipeline
1. **User A** drafts a message.
2. A random AES-256 key and IV are generated.
3. The message is encrypted via AES-256-GCM.
4. The AES key is wrapped with **User B's** RSA Public Key.
5. The plaintext is signed using **User A's** ECDSA Private Key.
6. The bundle `(ciphertext, iv, wrapped_key, signature)` is transmitted.
7. **User B** unwraps the AES key, decrypts the ciphertext, and verifies the signature.
