const express = require('express');
const threatEngine = require('../services/threatEngine');
const authMiddleware = require('../middleware/auth');
const { simulateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
router.use(authMiddleware);

const payloads = {
  mitm:       { type: 'mitm',           severity: 'critical', blocked: true  },
  replay:     { type: 'replay-attack',  severity: 'high',     blocked: true  },
  tamper:     { type: 'message-tamper', severity: 'high',     blocked: false },
  bruteforce: { type: 'brute-force',    severity: 'medium',   blocked: true  },
};

function randomIp() {
  const r = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  return `${r(1, 255)}.${r(0, 255)}.${r(0, 255)}.${r(1, 254)}`;
}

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
      ...payload,
      sourceIp,
      userId: req.user._id,
      metadata: { simulated: true },
    });
    return res.json({
      success: true,
      threat: {
        id: log._id.toString(),
        type: log.type,
        severity: log.severity,
        sourceIp: log.sourceIp,
        timestamp: log.timestamp.toISOString(),
        blocked: log.blocked,
      },
    });
  } catch (err) {
    console.error('Simulate error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Simulation failed.', status: 500 },
    });
  }
});

module.exports = router;
