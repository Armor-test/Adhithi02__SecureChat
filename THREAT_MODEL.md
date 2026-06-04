# Threat Model & Security Posture

## Assets
1. **User Credentials**: Passwords, MFA Tokens.
2. **Cryptographic Keys**: RSA, ECDSA, AES keys.
3. **Message Payloads**: Confidential user communication.
4. **Session Integrity**: JWT Tokens.

## Attack Vectors & Mitigations

### 1. Eavesdropping / Network Sniffing (MITM)
- **Threat**: An attacker intercepts WebSocket or HTTP traffic.
- **Mitigation**: All data is encrypted via TLS (HTTPS/WSS) in transit. Furthermore, payloads are encrypted end-to-end via AES-256-GCM. An intercepted packet yields only randomized ciphertext.

### 2. Message Tampering
- **Threat**: An attacker alters the encrypted payload in transit to manipulate the resulting plaintext.
- **Mitigation**: AES-GCM provides authenticated encryption. Any bit flip invalidates the Auth Tag. Additionally, the plaintext is signed with ECDSA; tampering invalidates the signature. Clients report these failures to the SOC.

### 3. Replay Attacks
- **Threat**: An attacker captures a valid encrypted message and resends it later to duplicate the action.
- **Mitigation**: Nonces are stored in Redis (`nonce:{nonce}`, 60s TTL) and MongoDB (unique index). Duplicates emit `replay-attack`, block delivery, and notify the sender via `message:rejected`. Live demo: Chat **Replay** after sending a message.

### 4. Credential Stuffing / Brute Force
- **Threat**: Automated guessing of user passwords.
- **Mitigation**: Redis tracks failed logins per IP (`fails:{ip}`). After **more than 5** failures in 5 minutes, the IP is flagged (`brute-force`) and rate-limited. Passwords use bcrypt. Live demo: Chat **Brute force** button or failed login attempts.

### 5. Session Hijacking
- **Threat**: An attacker steals a JWT and attempts to use it from a different location.
- **Mitigation**: The backend correlates the JWT session with the originating IP address. A sudden IP change triggers a `session-hijack` alert and terminates the session.

### 6. Unknown Device Login
- **Threat**: Legitimate credentials are used on an unrecognized machine.
- **Mitigation**: A client-side hardware/browser fingerprint is passed during login. If the fingerprint is novel, the system flags `unknown-device` and mandates secondary verification.

### 7. Server Compromise
- **Threat**: The database or server infrastructure is breached.
- **Mitigation**: Private keys and plaintext messages are never stored on the server. The attacker gains only ciphertext, public keys, and bcrypt hashes. E2E confidentiality remains intact.
