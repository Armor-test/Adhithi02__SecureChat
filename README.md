# SecureChat

SecureChat is a research-grade, end-to-end encrypted real-time communication system augmented with a built-in Security Operations Center (SOC) dashboard. The system guarantees cryptographic confidentiality, message integrity, and sender authenticity while actively monitoring and mitigating network-level threats.

## Key Features

1. **End-to-End Encryption (E2EE)**
   - AES-256-GCM for message confidentiality.
   - RSA-OAEP for secure session key exchange.
   - ECDSA P-256 for cryptographic signatures and non-repudiation.
2. **Real-time Threat SOC / SIEM**
   - Active tracking of active users and network threat events.
   - Packet logging and E2E visualization.
3. **Advanced Threat Engine**
   - Mitigates Replay Attacks, MITM, Message Tampering, Brute Force, Unknown Devices, and Session Hijacking.
4. **MFA Authentication**
   - JWT + TOTP verification for secure sessions.

## Project Structure

- `frontend/` - React frontend (Vite + Socket.io-client)
- `backend/` - Node.js backend (Express + Socket.io)
- `evaluation/` - Automated scripts for performance and security benchmarking

## Documentation

The architecture, threat model, and evaluation methodologies are extensively documented for research paper inclusion:

- [ARCHITECTURE.md](./ARCHITECTURE.md) - System design and cryptographic pipeline.
- [THREAT_MODEL.md](./THREAT_MODEL.md) - Security posture and attack vector mitigation.
- [EVALUATION.md](./EVALUATION.md) - Methodology for benchmarking.
- [RESULTS.md](./RESULTS.md) - Expected performance and security results.
- [IMPLEMENTATION_CHECKLIST.md](./IMPLEMENTATION_CHECKLIST.md) - Tasks implemented for the research release.

## Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB running on `localhost:27017`
- Redis running on `localhost:6379`

### Setup

1. **Backend:**
```bash
cd backend
npm install
cp .env.example .env
# Edit .env to configure your SMTP and Secret keys
npm run dev
```

2. **Frontend:**
```bash
cd frontend
npm install
npm run dev
```

### Evaluation Mode
To run the evaluation benchmarking scripts:
```bash
cd backend
npm run eval:all
```
Results will be generated in `evaluation/results/` as CSV files.