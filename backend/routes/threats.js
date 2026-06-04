const express = require('express');
const ThreatLog = require('../models/ThreatLog');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

// All threat routes are protected
router.use(authMiddleware);

// ─── GET /api/threats/recent?limit=50 ───────────────────────────────────────
// Used by SOC dashboard to display latest detected threats.
router.get('/recent', async (req, res) => {
  try {
    let limit = parseInt(req.query.limit, 10) || 50;

    if (limit > 200) {
      limit = 200;
    }

    const threats = await ThreatLog.find()
      .sort({ timestamp: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    const formattedThreats = threats.map((t) => ({
      id: t._id ? t._id.toString() : t.id,
      type: t.type || 'unknown',
      severity: t.severity || 'low',
      sourceIp: t.sourceIp || '0.0.0.0',
      userId: t.userId ? t.userId.toString() : null,
      metadata: t.metadata || {},
      timestamp: t.timestamp
        ? new Date(t.timestamp).toISOString()
        : t.createdAt
          ? new Date(t.createdAt).toISOString()
          : new Date().toISOString(),
      blocked: Boolean(t.blocked),
    }));

    return res.json({
      success: true,
      threats: formattedThreats,
    });
  } catch (err) {
    console.error('Get threats error:', err.message);

    return res.status(500).json({
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch threats.',
        status: 500,
      },
    });
  }
});

// ─── GET /api/threats/stats ─────────────────────────────────────────────────
// Used by SOC dashboard stat cards and chart.
router.get('/stats', async (req, res) => {
  try {
    const total = await ThreatLog.countDocuments();
    const blocked = await ThreatLog.countDocuments({ blocked: true });

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const last24h = await ThreatLog.countDocuments({
      timestamp: { $gte: twentyFourHoursAgo },
    });

    const typeAgg = await ThreatLog.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
        },
      },
    ]);

    const byType = {
      'brute-force': 0,
      'replay-attack': 0,
      'unknown-device': 0,
      'session-hijack': 0,
      mitm: 0,
      'message-tamper': 0,
      'login-attempt': 0,
    };

    for (const entry of typeAgg) {
      if (entry && entry._id) {
        byType[entry._id] = entry.count;
      }
    }

    const stats = {
      total,
      byType,
      blocked,
      last24h,
    };

    return res.json({
      success: true,

      // Direct fields for existing/frontend fallback compatibility
      total,
      byType,
      blocked,
      last24h,

      // Nested object for dashboardService compatibility
      stats,
    });
  } catch (err) {
    console.error('Get threat stats error:', err.message);

    return res.status(500).json({
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch threat stats.',
        status: 500,
      },
    });
  }
});

module.exports = router;