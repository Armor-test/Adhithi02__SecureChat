const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const threatEngine = require('../services/threatEngine');
const Message = require('../models/Message');
const { getClientIp, lookupIp, buildGeoPayload } = require('../services/geolocation');

/** Map<userId, session info + optional geo> */
const activeUsers = new Map();

function emitUserToAdmin(io, event, payload) {
  io.to('admin').emit(event, payload);
}

function publicSession(userId, entry) {
  return {
    userId,
    username: entry.username,
    sessionId: entry.socketId || entry.sessionId,
    connectedAt: entry.connectedAt,
    lat: entry.lat ?? null,
    lng: entry.lng ?? null,
    city: entry.city ?? '',
    country: entry.country ?? '',
    geoSource: entry.geoSource ?? null,
    region: entry.region ?? '',
  };
}

function initSocket(server, app) {
  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  if (app) {
    app.set('io', io);
    app.locals.io = io;
    app.locals.activeUsers = activeUsers;
  }

  global.io = io;
  global.activeUsers = activeUsers;

  threatEngine.init(io);

  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = payload.id;
      socket.username = payload.username;
      socket.role = payload.role;
      next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    const { userId, username, role } = socket;
    const clientIp = getClientIp(socket);

    socket.join(`user:${userId}`);
    if (role === 'admin') {
      socket.join('admin');
    }

    const connectedAt = new Date().toISOString();

    const entry = {
      userId,
      socketId: socket.id,
      sessionId: socket.id,
      username,
      connectedAt,
      clientIp,
    };

    activeUsers.set(userId, entry);

    emitUserToAdmin(io, 'user:connected', publicSession(userId, entry));

    // IP-based geo (works on public IPs; localhost needs browser GPS via session:geo)
    lookupIp(clientIp).then((geo) => {
      if (!geo) return;
      const current = activeUsers.get(userId);
      if (!current) return;
      Object.assign(current, buildGeoPayload(geo));
      emitUserToAdmin(io, 'user:geo-updated', publicSession(userId, current));
    });

    socket.on('session:geo', (payload) => {
      if (!payload || typeof payload.lat !== 'number' || typeof payload.lng !== 'number') return;

      const current = activeUsers.get(userId);
      if (!current) return;

      Object.assign(current, {
        lat: payload.lat,
        lng: payload.lng,
        city: payload.city || current.city || '',
        country: payload.country || current.country || '',
        geoSource: payload.source || 'gps',
        region: [payload.city, payload.country].filter(Boolean).join(', ') || 'GPS location',
      });

      emitUserToAdmin(io, 'user:geo-updated', publicSession(userId, current));
    });

    socket.on('admin:join', () => {
      if (socket.role === 'admin') {
        socket.join('admin');
      }
    });

    socket.on('message:send', async (payload) => {
      if (
        !payload ||
        !payload.to ||
        !payload.ciphertext ||
        !payload.iv ||
        !payload.encryptedAESKey ||
        !payload.signature ||
        !payload.nonce
      ) {
        return;
      }

      const ip = clientIp || 'unknown';
      const isReplay = await threatEngine.checkReplay(payload.nonce, ip);
      if (isReplay) {
        socket.emit('message:rejected', {
          reason: 'replay-attack',
          nonce: payload.nonce,
          blocked: true,
        });
        return;
      }

      let messageRecord;
      try {
        messageRecord = await Message.create({
          from: userId,
          to: payload.to,
          ciphertext: payload.ciphertext,
          iv: payload.iv,
          encryptedAESKey: payload.encryptedAESKey,
          signature: payload.signature,
          nonce: payload.nonce,
        });
      } catch (err) {
        if (err.code === 11000 && err.keyPattern && err.keyPattern.nonce) {
          await threatEngine.emit({
            type: 'replay-attack',
            severity: 'high',
            sourceIp: ip,
            userId,
            metadata: { nonce: payload.nonce },
            blocked: true,
          });
          socket.emit('message:rejected', {
            reason: 'replay-attack',
            nonce: payload.nonce,
            blocked: true,
          });
        }
        return;
      }

      const message = {
        id: messageRecord._id.toString(),
        from: userId,
        to: payload.to,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        encryptedAESKey: payload.encryptedAESKey,
        signature: payload.signature,
        nonce: payload.nonce,
        timestamp: messageRecord.timestamp.toISOString(),
      };

      io.to(`user:${payload.to}`).emit('message:new', message);

      const packetEvent = {
        from: userId,
        to: payload.to,
        timestamp: message.timestamp,
        algorithm: 'AES-256-GCM',
        signed: true,
        verified: 'client-side',
        ciphertextPreview: `${payload.ciphertext.substring(0, 16)}...`,
        noncePreview: `${payload.nonce.substring(0, 8)}...`,
      };

      io.to('admin').emit('packet:logged', packetEvent);
    });

    socket.on('disconnect', () => {
      activeUsers.delete(userId);
      emitUserToAdmin(io, 'user:disconnected', { userId, username });
    });
  });

  return io;
}

function getActiveUsers() {
  return activeUsers;
}

module.exports = { initSocket, getActiveUsers };
