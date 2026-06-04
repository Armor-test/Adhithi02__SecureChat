# Project structure

```
crypto/
├── DEMO.md                    # Viva demo script (start here)
├── PROJECT_STRUCTURE.md       # This file
├── CHANGELOG.md               # Recent feature summary
├── README.md
├── ARCHITECTURE.md
├── THREAT_MODEL.md
├── contract.md
│
├── backend/
│   ├── index.js               # Express + HTTP server, route mounts
│   ├── stubs.js               # Mock API (no Mongo/Redis)
│   ├── .env.example
│   ├── models/
│   │   ├── User.js
│   │   ├── Message.js
│   │   └── ThreatLog.js
│   ├── routes/
│   │   ├── auth.js            # Register, login, MFA, refresh
│   │   ├── users.js           # Profile, keys, active sessions
│   │   ├── messages.js        # Encrypted message history
│   │   ├── threats.js         # Stats, feed, client tamper report
│   │   ├── simulate.js        # Admin SOC attack simulation
│   │   └── demo.js            # Live attack triggers (chat demos)
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── requireAdmin.js
│   │   └── rateLimiter.js
│   ├── services/
│   │   ├── threatEngine.js    # Redis + Mongo threat logic
│   │   ├── geolocation.js     # IP / GPS session map
│   │   ├── mailer.js          # MFA email
│   │   ├── redis.js
│   │   └── seed.js
│   ├── sockets/
│   │   └── index.js           # E2E relay, replay block, admin events
│   └── scripts/
│       └── enable-mfa.js
│
├── frontend/
│   └── src/
│       ├── App.jsx            # Routes, navbar, admin guard
│       ├── socket.js            # Socket.io client
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── ChatPage.jsx
│       │   ├── DashboardPage.jsx   # SOC (admin)
│       │   └── AdminAccessPage.jsx
│       ├── components/
│       │   ├── LiveAttackDemo.jsx  # Live attacks in chat
│       │   ├── CryptoDemo.jsx      # Encrypt pipeline UI
│       │   ├── MessageBubble.jsx
│       │   ├── KeyVerifyModal.jsx
│       │   ├── LivePacketTracer.jsx
│       │   └── dashboard/          # SOC widgets
│       │       ├── SocPanel.jsx
│       │       ├── SocGuide.jsx
│       │       ├── SessionMap.jsx
│       │       ├── Threatfeed.jsx
│       │       ├── Threatchart.jsx
│       │       ├── Attackpanel.jsx
│       │       ├── Packetlog.jsx
│       │       ├── Keyexchangeviz.jsx
│       │       └── Statcard.jsx
│       ├── crypto/              # Web Crypto (browser only)
│       ├── services/
│       │   ├── api.js
│       │   ├── messageService.js
│       │   ├── dashboardService.js
│       │   ├── authService.js
│       │   └── sessionPersist.js
│       └── utils/
│           ├── classification.js
│           ├── sessionMap.js
│           └── shareLocation.js
│
└── evaluation/
    └── results/                 # Benchmark CSV output
```

## API overview

| Prefix | Purpose |
|--------|---------|
| `/api/auth` | Login, register, MFA, refresh |
| `/api/users` | Profile, keys, active sessions |
| `/api/messages` | Ciphertext history |
| `/api/threats` | SOC stats & feed (admin), tamper report |
| `/api/simulate` | Admin batch attack demo |
| `/api/demo` | Live attack triggers from chat |

## Socket events (admin SOC)

- `threat:detected` — new alert
- `user:connected` / `user:disconnected` / `user:geo-updated` — session map
- `packet:logged` — encrypted traffic preview
- `message:rejected` — replay blocked (sender)
