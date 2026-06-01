const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema(
  {
    fingerprint: { type: String, required: true },
    userAgent: { type: String, default: '' },
    lastSeen: { type: Date, default: Date.now },
    trusted: { type: Boolean, default: false },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    salt: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    publicKey: { type: String, default: null },
    signingPublicKey: { type: String, default: null },
    devices: [deviceSchema],
    totpSecret: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
