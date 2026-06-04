const express = require('express');
const threatEngine = require('../services/threatEngine');
const authMiddleware = require('../middleware/auth');
const requireAdmin = require('../middleware/requireAdmin');
const { simulateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// Attack simulation is admin-only (SOC demo tooling)
router.use(authMiddleware, requireAdmin);

const payloads = {
  mitm: {
    type: 'mitm',
    severity: 'critical',
    blocked: true,
    message: 'Intercepted packet detected. Certificate mismatch. Connection terminated.',
  },

  replay: {
    type: 'replay-attack',
    severity: 'high',
    blocked: true,
    message: 'Duplicate nonce detected. Packet ID generated. BLOCKED.',
  },

  tamper: {
    type: 'message-tamper',
    severity: 'high',
    blocked: false,
    message: 'Message hash mismatch. Signature verification FAILED. Alert raised.',
  },

  bruteforce: {
    type: 'brute-force',
    severity: 'medium',
    blocked: true,
    message: '6 failed login attempts from suspicious IP. IP flagged and rate limited.',
  },

  'unknown-device': {
    type: 'unknown-device',
    severity: 'medium',
    blocked: false,
    message: 'Login from unrecognized device fingerprint. Verification required.',
  },

  'session-hijack': {
    type: 'session-hijack',
    severity: 'critical',
    blocked: true,
    message: 'Session token presented from conflicting IP address. Session terminated.',
  },
};

function randomIp() {
  const r = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  return `${r(1, 255)}.${r(0, 255)}.${r(0, 255)}.${r(1, 254)}`;
}

const DEMO_ORDER = [
  'mitm',
  'replay',
  'tamper',
  'bruteforce',
  'unknown-device',
  'session-hijack',
];

// ─── POST /api/simulate/demo-all ────────────────────────────────────────────
// Runs all six attack demos in sequence (one request — good for viva presentations)
router.post('/demo-all', simulateLimiter, async (req, res) => {
  try {
    const threats = [];

    for (const attackType of DEMO_ORDER) {
      const payload = payloads[attackType];
      if (!payload) continue;

      const sourceIp = randomIp();
      const log = await threatEngine.emit({
        type: payload.type,
        severity: payload.severity,
        blocked: payload.blocked,
        sourceIp,
        userId: req.user._id,
        metadata: {
          simulated: true,
          attackType,
          message: payload.message,
          demoBatch: true,
        },
      });

      threats.push({
        id: log._id ? log._id.toString() : log.id,
        type: log.type,
        severity: log.severity,
        sourceIp: log.sourceIp,
        attackType,
        timestamp: log.timestamp
          ? new Date(log.timestamp).toISOString()
          : new Date().toISOString(),
        blocked: Boolean(log.blocked),
        message: payload.message,
        metadata: log.metadata,
      });
    }

    return res.json({
      success: true,
      count: threats.length,
      threats,
    });
  } catch (err) {
    console.error('Demo-all simulate error:', err.message);
    return res.status(500).json({
      error: {
        code: 'SERVER_ERROR',
        message: 'Full demo simulation failed.',
        status: 500,
      },
    });
  }
});

// ─── POST /api/simulate/:attackType ─────────────────────────────────────────
// Valid attackTypes: mitm, replay, tamper, bruteforce, unknown-device, session-hijack
router.post('/:attackType', simulateLimiter, async (req, res) => {
  try {
    const { attackType } = req.params;
    const payload = payloads[attackType];

    if (!payload) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `Unknown attack type: ${attackType}. Allowed: ${Object.keys(payloads).join(', ')}`,
          status: 400,
        },
      });
    }

    const sourceIp = randomIp();

    const log = await threatEngine.emit({
      type: payload.type,
      severity: payload.severity,
      blocked: payload.blocked,
      sourceIp,
      userId: req.user._id,
      metadata: {
        simulated: true,
        attackType,
        message: payload.message,
      },
    });

    const threat = {
      id: log._id ? log._id.toString() : log.id,
      type: log.type,
      severity: log.severity,
      sourceIp: log.sourceIp,
      userId: log.userId ? log.userId.toString() : req.user._id.toString(),
      timestamp: log.timestamp
        ? new Date(log.timestamp).toISOString()
        : new Date().toISOString(),
      blocked: Boolean(log.blocked),
      message: payload.message,
      metadata: log.metadata || {
        simulated: true,
        attackType,
        message: payload.message,
      },
    };

    return res.json({
      success: true,
      threat,
    });
  } catch (err) {
    console.error('Simulate error:', err.message);

    return res.status(500).json({
      error: {
        code: 'SERVER_ERROR',
        message: 'Simulation failed.',
        status: 500,
      },
    });
  }
});

module.exports = router;