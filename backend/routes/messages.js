const express = require('express');
const Message = require('../models/Message');
const threatEngine = require('../services/threatEngine');
const authMiddleware = require('../middleware/auth');
const { messageLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// All routes are protected
router.use(authMiddleware);

// ─── POST /api/messages ─────────────────────────────────────────────────────
router.post('/', messageLimiter, async (req, res) => {
  try {
    const { to, ciphertext, iv, encryptedAESKey, signature, nonce } = req.body;

    // Validate required fields
    if (!to || !ciphertext || !iv || !encryptedAESKey || !signature || !nonce) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'All message fields are required: to, ciphertext, iv, encryptedAESKey, signature, nonce.',
          status: 400,
        },
      });
    }

    // Replay detection
    const isReplay = await threatEngine.checkReplay(nonce, req.ip);
    if (isReplay) {
      return res.status(400).json({
        error: {
          code: 'REPLAY_ATTACK_DETECTED',
          message: 'Duplicate nonce detected — possible replay attack.',
          status: 400,
        },
        nonceAccepted: false,
      });
    }

    // Save to MongoDB
    const message = await Message.create({
      from: req.user._id,
      to,
      ciphertext,
      iv,
      encryptedAESKey,
      signature,
      nonce,
    });

    // Relay to recipient via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${to}`).emit('message:new', {
        id: message._id.toString(),
        from: req.user._id.toString(),
        ciphertext,
        iv,
        encryptedAESKey,
        signature,
        nonce,
        timestamp: message.timestamp.toISOString(),
      });

      // Notify admin room
      const packetEvent = {
        from: req.user._id.toString(),
        to,
        timestamp: message.timestamp.toISOString(),
        algorithm: "AES-256-GCM",
        signed: true,
        verified: "client-side",
        ciphertextPreview: ciphertext.substring(0, 16) + '...',
        noncePreview: nonce.substring(0, 8) + '...'
      };
      io.to('admin').emit('packet:logged', packetEvent);
      io.emit('packet:logged', packetEvent);
    }

    return res.json({
      messageId: message._id.toString(),
      timestamp: message.timestamp.toISOString(),
      nonceAccepted: true,
    });
  } catch (err) {
    // Handle duplicate nonce at MongoDB level
    if (err.code === 11000 && err.keyPattern && err.keyPattern.nonce) {
      return res.status(400).json({
        error: {
          code: 'REPLAY_ATTACK_DETECTED',
          message: 'Duplicate nonce detected.',
          status: 400,
        },
        nonceAccepted: false,
      });
    }
    console.error('Send message error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to send message.', status: 500 },
    });
  }
});

// ─── GET /api/messages/:contactId ───────────────────────────────────────────
router.get('/:contactId', async (req, res) => {
  try {
    let limit = parseInt(req.query.limit, 10) || 50;
    if (limit > 100) limit = 100;

    const messages = await Message.find({
      $or: [
        { from: req.user._id, to: req.params.contactId },
        { from: req.params.contactId, to: req.user._id },
      ],
    })
      .sort({ timestamp: 1 })
      .limit(limit)
      .lean();

    return res.json({
      messages: messages.map((m) => ({
        id: m._id.toString(),
        from: m.from.toString(),
        to: m.to.toString(),
        ciphertext: m.ciphertext,
        iv: m.iv,
        encryptedAESKey: m.encryptedAESKey,
        signature: m.signature,
        nonce: m.nonce,
        timestamp: m.timestamp.toISOString(),
      })),
    });
  } catch (err) {
    console.error('Get messages error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch messages.', status: 500 },
    });
  }
});

module.exports = router;
