const ThreatLog = require('../models/ThreatLog');
const { getRedis } = require('./redis');

let io = null;

/**
 * Store the Socket.io instance for broadcasting threat events.
 * Call once after io is created.
 * @param {import('socket.io').Server} socketIo
 */
function init(socketIo) {
  io = socketIo;
}

/**
 * Create a ThreatLog and broadcast to the admin room.
 * @param {Object} data
 * @returns {Promise<Object>} The saved ThreatLog document
 */
async function emit({ type, severity, sourceIp = 'unknown', userId = null, metadata = {}, blocked = false }) {
  const log = await ThreatLog.create({
    type,
    severity,
    sourceIp,
    userId,
    metadata,
    blocked,
  });

  const payload = {
    id: log._id.toString(),
    type: log.type,
    severity: log.severity,
    sourceIp: log.sourceIp,
    userId: log.userId ? log.userId.toString() : null,
    metadata: log.metadata,
    timestamp: log.timestamp.toISOString(),
    blocked: log.blocked,
  };

  if (io) {
    io.to('admin').emit('threat:detected', payload);
    // Also emit globally for demo purposes so dashboard works without admin role
    io.emit('threat:detected', payload);
  }

  return log;
}

/**
 * Check and increment brute-force counter for an IP.
 * @param {string} ip
 * @returns {Promise<boolean>} true if blocked
 */
async function checkBruteForce(ip) {
  const redis = getRedis();
  const key = `fails:${ip}`;
  const count = await redis.incr(key);

  // Set TTL only on first increment
  if (count === 1) {
    await redis.expire(key, 300);
  }

  if (count > 5) {
    await emit({
      type: 'brute-force',
      severity: 'medium',
      sourceIp: ip,
      metadata: { failedAttempts: count },
      blocked: true,
    });
    return true;
  }

  return false;
}

/**
 * Reset the failed login counter for an IP (call on successful login).
 * @param {string} ip
 */
async function resetFailCount(ip) {
  const redis = getRedis();
  await redis.del(`fails:${ip}`);
}

/**
 * Check for replay attack via nonce deduplication.
 * @param {string} nonce
 * @param {string} ip
 * @returns {Promise<boolean>} true if replay detected
 */
async function checkReplay(nonce, ip) {
  const redis = getRedis();
  const key = `nonce:${nonce}`;
  const exists = await redis.exists(key);

  if (exists) {
    await emit({
      type: 'replay-attack',
      severity: 'high',
      sourceIp: ip,
      metadata: { nonce },
      blocked: true,
    });
    return true;
  }

  await redis.setex(key, 60, '1');
  return false;
}

/**
 * Check if a device fingerprint is known for the user.
 * @param {Object} user - Mongoose User document
 * @param {string} fingerprint
 * @param {string} ip
 * @returns {Promise<boolean>} true if unknown device
 */
async function checkUnknownDevice(user, fingerprint, ip) {
  if (!fingerprint) return false;

  const device = user.devices.find((d) => d.fingerprint === fingerprint);

  if (!device) {
    await emit({
      type: 'unknown-device',
      severity: 'medium',
      sourceIp: ip,
      userId: user._id,
      metadata: { fingerprint, username: user.username },
      blocked: false,
    });
    return true;
  }

  // Known device — update lastSeen
  device.lastSeen = new Date();
  await user.save();
  return false;
}

/**
 * Bind a session to an IP for hijack detection.
 * @param {string} userId
 * @param {string} ip
 */
async function bindSessionIp(userId, ip) {
  const redis = getRedis();
  await redis.setex(`session-ip:${userId}`, 86400, ip);
}

/**
 * Check if the current request IP differs from the session-bound IP.
 * @param {string} userId
 * @param {string} currentIp
 * @returns {Promise<boolean>} true if hijacked
 */
async function checkSessionHijack(userId, currentIp) {
  const redis = getRedis();
  const boundIp = await redis.get(`session-ip:${userId}`);

  if (boundIp && boundIp !== currentIp) {
    await emit({
      type: 'session-hijack',
      severity: 'critical',
      sourceIp: currentIp,
      userId,
      metadata: { originalIp: boundIp, currentIp },
      blocked: true,
    });
    return true;
  }

  return false;
}

module.exports = {
  init,
  emit,
  checkBruteForce,
  resetFailCount,
  checkReplay,
  checkUnknownDevice,
  bindSessionIp,
  checkSessionHijack,
};
