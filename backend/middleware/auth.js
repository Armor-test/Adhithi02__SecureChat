const jwt = require('jsonwebtoken');
const User = require('../models/User');
const threatEngine = require('../services/threatEngine');

/**
 * JWT verification middleware with session hijack detection.
 * Attaches req.user and req.token on success.
 */
async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(403).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'Missing or invalid authorization header.',
          status: 403,
        },
      });
    }

    const token = authHeader.split(' ')[1];

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          error: {
            code: 'AUTH_TOKEN_EXPIRED',
            message: 'Token has expired. Please refresh or login again.',
            status: 401,
          },
        });
      }
      return res.status(401).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'Invalid token.',
          status: 401,
        },
      });
    }

    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(403).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'User not found.',
          status: 403,
        },
      });
    }

    // Session hijack detection
    const hijacked = await threatEngine.checkSessionHijack(payload.id, req.ip);
    if (hijacked) {
      return res.status(403).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'Session hijack detected. Access denied.',
          status: 403,
        },
      });
    }

    req.user = user;
    req.token = payload;
    next();
  } catch (err) {
    return res.status(500).json({
      error: {
        code: 'SERVER_ERROR',
        message: 'Authentication error.',
        status: 500,
      },
    });
  }
}

module.exports = authMiddleware;
