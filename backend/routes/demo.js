const express = require('express');
const authMiddleware = require('../middleware/auth');
const threatEngine = require('../services/threatEngine');
const { loginLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.use(authMiddleware);

/** Register failed login attempts against caller IP (real brute-force counter). */
router.post('/live/brute-force', loginLimiter, async (req, res) => {
  try {
    const ip = req.ip || 'unknown';
    let blocked = false;

    for (let i = 0; i < 6; i++) {
      blocked = await threatEngine.checkBruteForce(ip);
      if (blocked) break;
    }

    return res.json({
      success: true,
      blocked,
      message: blocked
        ? 'Brute-force threshold exceeded — IP flagged in threat engine.'
        : 'Failed attempts recorded.',
    });
  } catch (err) {
    console.error('Live brute-force demo error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Demo failed.', status: 500 },
    });
  }
});

/** Present an unknown device fingerprint for the current user. */
router.post('/live/unknown-device', async (req, res) => {
  try {
    const fingerprint = `live_demo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const unknown = await threatEngine.checkUnknownDevice(req.user, fingerprint, req.ip);

    return res.json({
      success: true,
      unknownDevice: unknown,
      message: unknown
        ? 'Unknown device fingerprint reported to SOC.'
        : 'Device already known (demo fingerprint not added to account).',
    });
  } catch (err) {
    console.error('Live unknown-device demo error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Demo failed.', status: 500 },
    });
  }
});

/** Bind session to current IP then simulate request from conflicting IP. */
router.post('/live/session-hijack', async (req, res) => {
  try {
    const userId = req.user._id.toString();
    await threatEngine.bindSessionIp(userId, req.ip);
    const detected = await threatEngine.checkSessionHijack(userId, '203.0.113.99');

    return res.json({
      success: true,
      detected,
      message: detected
        ? 'Session hijack detected — conflicting IP logged to SOC.'
        : 'Session IP binding updated (no conflict).',
    });
  } catch (err) {
    console.error('Live session-hijack demo error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Demo failed.', status: 500 },
    });
  }
});

module.exports = router;
