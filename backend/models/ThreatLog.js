const mongoose = require('mongoose');

const threatLogSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['brute-force', 'replay-attack', 'unknown-device', 'session-hijack', 'mitm', 'message-tamper', 'login-attempt'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true,
    },
    sourceIp: { type: String, default: 'unknown' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now },
    blocked: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ThreatLog', threatLogSchema);
