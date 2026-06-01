const express = require('express');
const crypto = require('crypto');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');
const { getActiveUsers } = require('../sockets/index');

const router = express.Router();

// All routes are protected
router.use(authMiddleware);

// ─── PUT /api/users/me/keys ─────────────────────────────────────────────────
// Called by client immediately after login key generation.
// Old public key is replaced — messages encrypted to the old key
// cannot be decrypted in this session. Forward secrecy by design.
router.put('/me/keys', async (req, res) => {
  try {
    const { publicKey, signingPublicKey } = req.body;

    if (
      !publicKey ||
      !signingPublicKey ||
      typeof publicKey !== 'string' ||
      typeof signingPublicKey !== 'string' ||
      !publicKey.trim() ||
      !signingPublicKey.trim()
    ) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'publicKey and signingPublicKey are required non-empty strings.',
          status: 400,
        },
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'User not found.', status: 404 },
      });
    }

    user.publicKey = publicKey.trim();
    user.signingPublicKey = signingPublicKey.trim();
    await user.save();

    return res.json({ success: true });
  } catch (err) {
    console.error('Update keys error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to update keys.', status: 500 },
    });
  }
});

// ─── GET /api/users/active ──────────────────────────────────────────────────
router.get('/active', async (req, res) => {
  try {
    const activeMap = getActiveUsers();
    const users = [];

    for (const [userId, info] of activeMap) {
      const user = await User.findById(userId).select('publicKey username').lean();
      if (!user) continue;

      let keyFingerprint = '';
      if (user.publicKey) {
        keyFingerprint = crypto
          .createHash('sha256')
          .update(user.publicKey)
          .digest('hex')
          .slice(0, 16);
      }

      users.push({
        id: userId,
        username: info.username,
        sessionId: info.socketId,
        connectedAt: info.connectedAt,
        keyFingerprint,
      });
    }

    return res.json({ users });
  } catch (err) {
    console.error('Active users error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch active users.', status: 500 },
    });
  }
});

// ─── GET /api/users/:id/keys ────────────────────────────────────────────────
router.get('/:id/keys', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('publicKey signingPublicKey')
      .lean();
    if (!user) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'User not found.', status: 404 },
      });
    }

    return res.json({
      userId: req.params.id,
      publicKey: user.publicKey,
      signingPublicKey: user.signingPublicKey || '',
    });
  } catch (err) {
    console.error('Get keys error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch keys.', status: 500 },
    });
  }
});

module.exports = router;
