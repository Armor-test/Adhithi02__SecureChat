const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const threatEngine = require('../services/threatEngine');

/** Map<userId, { socketId, username, connectedAt }> */
const activeUsers = new Map();

/**
 * Initialise Socket.io on the HTTP server.
 * @param {import('http').Server} server
 * @returns {import('socket.io').Server}
 */
function initSocket(server) {
  const io = new Server(server, {
    cors: { origin: '*' },
  });

  // Initialise threat engine with io (once)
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

    // Track active user
    activeUsers.set(userId, {
      socketId: socket.id,
      username,
      connectedAt: new Date().toISOString(),
    });

    // Notify admins
    io.to('admin').emit('user:connected', {
      userId,
      username,
      connectedAt: new Date().toISOString(),
    });

    // Admin join event (for dashboard)
    socket.on('admin:join', () => {
      if (socket.role === 'admin') {
        socket.join('admin');
      }
    });

    // Message relay via socket
    socket.on('message:send', (payload) => {
      if (!payload || !payload.to || !payload.ciphertext) return;

      const message = {
        id: require('uuid').v4(),
        from: userId,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        encryptedAESKey: payload.encryptedAESKey,
        signature: payload.signature,
        nonce: payload.nonce,
        timestamp: new Date().toISOString(),
      };

      // Deliver to recipient
      io.to(`user:${payload.to}`).emit('message:new', message);

      // Notify admin room
      io.to('admin').emit('message:sent', {
        from: userId,
        to: payload.to,
        timestamp: message.timestamp,
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      activeUsers.delete(userId);
      io.to('admin').emit('user:disconnected', { userId, username });
    });
  });

  return io;
}

/**
 * Get the active users map.
 * @returns {Map<string, {socketId: string, username: string, connectedAt: string}>}
 */
function getActiveUsers() {
  return activeUsers;
}

module.exports = { initSocket, getActiveUsers };
