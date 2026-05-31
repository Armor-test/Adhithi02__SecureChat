const express = require('express');
const ThreatLog = require('../models/ThreatLog');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/recent', async (req, res) => {
  try {
    let limit = parseInt(req.query.limit, 10) || 50;
    if (limit > 200) limit = 200;
    const threats = await ThreatLog.find().sort({ timestamp: -1 }).limit(limit).lean();
    return res.json({
      threats: threats.map((t) => ({
        id: t._id.toString(),
        type: t.type,
        severity: t.severity,
        sourceIp: t.sourceIp,
        userId: t.userId ? t.userId.toString() : null,
        metadata: t.metadata,
        timestamp: t.timestamp.toISOString(),
        blocked: t.blocked,
      })),
    });
  } catch (err) {
    console.error('Get threats error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch threats.', status: 500 },
    });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const total = await ThreatLog.countDocuments();
    const blocked = await ThreatLog.countDocuments({ blocked: true });
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const last24h = await ThreatLog.countDocuments({ timestamp: { $gte: twentyFourHoursAgo } });
    const typeAgg = await ThreatLog.aggregate([
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ]);
    const byType = {
      'brute-force': 0, 'replay-attack': 0, 'unknown-device': 0,
      'session-hijack': 0, 'mitm': 0, 'message-tamper': 0, 'login-attempt': 0,
    };
    for (const e of typeAgg) {
      if (byType.hasOwnProperty(e._id)) byType[e._id] = e.count;
    }
    return res.json({ total, byType, blocked, last24h });
  } catch (err) {
    console.error('Get threat stats error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch threat stats.', status: 500 },
    });
  }
});

module.exports = router;
