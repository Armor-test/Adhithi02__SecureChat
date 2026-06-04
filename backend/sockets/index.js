const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const threatEngine = require('../services/threatEngine');

/** Map<userId, { socketId, username, connectedAt }> */
const activeUsers = new Map();

/**
 * Initialise Socket.io on the HTTP server.
 * @param {import('http').Server} server
 * @param {import('express').Express} app
 * @returns {import('socket.io').Server}
 */
function initSocket(server, app) {
  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Make io accessible inside routes like routes/simulate.js
  if (app) {
    app.set('io', io);
    app.locals.io = io;
    app.locals.activeUsers = activeUsers;
  }

  // Optional global fallback
  global.io = io;
  global.activeUsers = activeUsers;

  // Initialise threat engine with io
  threatEngine.init(io);

  // JWT auth middleware on handshake
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);

      socket.userId = payload.id;
      socket.username = payload.username;
      socket.role = payload.role;

      next();
    } catch (err) {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, username, role } = socket;

    // Join personal room
    socket.join(`user:${userId}`);

    // Admin room
    if (role === 'admin') {
      socket.join('admin');
    }

    const connectedAt = new Date().toISOString();

    // Track active user
    activeUsers.set(userId, {
      userId,
      socketId: socket.id,
      sessionId: socket.id,
      username,
      connectedAt,
    });

    // Notify dashboard/admin listeners
    io.to('admin').emit('user:connected', {
      userId,
      username,
      sessionId: socket.id,
      connectedAt,
    });

    // Also emit globally so dashboard works even if user is not admin
    io.emit('user:connected', {
      userId,
      username,
      sessionId: socket.id,
      connectedAt,
    });

    // Admin join event for dashboard
    socket.on('admin:join', () => {
      if (socket.role === 'admin') {
        socket.join('admin');
      }
    });

    // Message relay via socket
    socket.on('message:send', (payload) => {
      if (!payload || !payload.to || !payload.ciphertext) return;

      const message = {
        id: uuidv4(),
        from: userId,
        to: payload.to,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        encryptedAESKey: payload.encryptedAESKey,
        signature: payload.signature,
        nonce: payload.nonce,
        timestamp: new Date().toISOString(),
      };

      // Deliver encrypted message to recipient only
      io.to(`user:${payload.to}`).emit('message:new', message);

      // Notify dashboard/admin room for packet log
      const packetEvent = {
        from: userId,
        to: payload.to,
        timestamp: message.timestamp,
      };

      io.to('admin').emit('message:sent', packetEvent);

      // Also emit globally so PacketLog works during demo even if dashboard user is not admin
      io.emit('message:sent', packetEvent);
    });

    // Disconnect
    socket.on('disconnect', () => {
      activeUsers.delete(userId);

      const disconnectPayload = {
        userId,
        username,
      };

      io.to('admin').emit('user:disconnected', disconnectPayload);

      // Also emit globally for dashboard demo
      io.emit('user:disconnected', disconnectPayload);
    });
  });

  return io;
}

/**
 * Get the active users map.
 * @returns {Map<string, {userId: string, socketId: string, sessionId: string, username: string, connectedAt: string}>}
 */
function getActiveUsers() {
  return activeUsers;
}

module.exports = { initSocket, getActiveUsers };