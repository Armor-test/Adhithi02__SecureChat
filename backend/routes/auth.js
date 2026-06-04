const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const User = require('../models/User');
const ThreatLog = require('../models/ThreatLog');
const threatEngine = require('../services/threatEngine');
const { getRedis } = require('../services/redis');
const { sendMfaEmail, isMfaEnabled, isNonDeliverableEmail } = require('../services/mailer');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiter');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

async function issueSession(user, req) {
  const token = jwt.sign(
    { id: user._id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );

  const refreshToken = jwt.sign({ id: user._id }, process.env.REFRESH_SECRET, { expiresIn: '7d' });

  const redis = getRedis();
  await redis.setex(`session:${user._id}`, 24 * 60 * 60, token);
  await redis.setex(`refresh:${user._id}`, 7 * 24 * 60 * 60, refreshToken);
  await threatEngine.bindSessionIp(user._id.toString(), req.ip);
  await threatEngine.resetFailCount(req.ip);

  return { token, refreshToken };
}

passport.use(
  new LocalStrategy({ usernameField: 'email', passwordField: 'password' }, async (email, password, done) => {
    try {
      const user = await User.findOne({ email: (email || '').toLowerCase() });
      if (!user) return done(null, false);

      const valid = await bcrypt.compare(password || '', user.passwordHash);
      if (!valid) return done(null, false);

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);

async function logLoginAttempt({ userId, ip, success, reason }) {
  await ThreatLog.create({
    type: 'login-attempt',
    severity: success ? 'low' : 'medium',
    sourceIp: ip,
    userId: userId || null,
    metadata: { success, reason },
    blocked: false,
  });
}

// ─── POST /api/auth/register ─────────────────────────────────────────────────
router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'username, email, and password are all required.',
          status: 400,
        },
      });
    }

    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email is already registered.',
          status: 400,
        },
      });
    }

    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Username is already taken.',
          status: 400,
        },
      });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const mfaOn = isMfaEnabled();
    let totpSecret = null;
    if (mfaOn) {
      const secret = speakeasy.generateSecret({
        name: `SecureChat (${email.toLowerCase()})`,
        length: 20,
      });
      totpSecret = secret.base32;
    }

    const user = await User.create({
      username,
      email: email.toLowerCase(),
      passwordHash,
      salt,
      totpSecret,
    });

    const { token, refreshToken } = await issueSession(user, req);

    return res.json({
      success: true,
      token,
      refreshToken,
      mfaEnabled: mfaOn,
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Register error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Registration failed.', status: 500 },
    });
  }
});

// ─── POST /api/auth/login ────────────────────────────────────────────────────
router.post('/login', loginLimiter, (req, res, next) => {
  passport.authenticate('local', { session: false }, async (err, user) => {
    try {
      if (err) {
        return res.status(500).json({
          error: { code: 'SERVER_ERROR', message: 'Login failed.', status: 500 },
        });
      }

      if (!user) {
        const blocked = await threatEngine.checkBruteForce(req.ip);
        await logLoginAttempt({ userId: null, ip: req.ip, success: false, reason: 'invalid_credentials' });

        if (blocked) {
          return res.status(429).json({
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many failed login attempts. Try again later.',
              status: 429,
            },
          });
        }

        return res.status(401).json({
          error: {
            code: 'AUTH_INVALID_CREDENTIALS',
            message: 'Invalid email or password.',
            status: 401,
          },
        });
      }

      // Reset brute-force counter on success
      await threatEngine.resetFailCount(req.ip);

      // Device fingerprint check
      const fingerprint = req.headers['x-device-fingerprint'] || '';
      const unknownDevice = await threatEngine.checkUnknownDevice(user, fingerprint, req.ip);

      // If unknown device, emit security:unknown-device to user's personal room
      if (unknownDevice && fingerprint) {
        const io = req.app.get('io');
        if (io) {
          io.to(`user:${user._id}`).emit('security:unknown-device', {
            userId: user._id.toString(),
            fingerprint,
          });
        }
      }

      // Add device if not already present
      if (fingerprint && !user.devices.find((d) => d.fingerprint === fingerprint)) {
        user.devices.push({
          fingerprint,
          userAgent: req.headers['user-agent'] || '',
          lastSeen: new Date(),
          trusted: false,
        });
        await user.save();
      }

      const requiresMFA = !!user.totpSecret;

      if (requiresMFA) {
        try {
          const otp = speakeasy.totp({ secret: user.totpSecret, encoding: 'base32' });
          await sendMfaEmail(user.email, otp);
        } catch (emailErr) {
          console.error('Failed to send MFA email:', emailErr.message);
          return res.status(500).json({
            error: {
              code: 'SERVER_ERROR',
              message: 'Failed to send OTP email. Check SMTP_* or EMAIL_USER/EMAIL_PASS in .env.',
              status: 500,
            },
          });
        }

        await logLoginAttempt({ userId: user._id, ip: req.ip, success: true, reason: 'mfa_pending' });

        // No JWT until OTP is verified — prevents bypassing MFA
        const otpDeliveryHint = isNonDeliverableEmail(user.email)
          ? 'This account has no real inbox. Open the terminal where the backend is running (npm run dev) — the 6-digit code is printed there.'
          : 'Check your email inbox for the 6-digit code.';

        return res.json({
          requiresMFA: true,
          userId: user._id.toString(),
          unknownDevice,
          otpDeliveryHint,
          user: {
            id: user._id.toString(),
            username: user.username,
            email: user.email,
            role: user.role,
          },
        });
      }

      const { token, refreshToken } = await issueSession(user, req);
      await logLoginAttempt({ userId: user._id, ip: req.ip, success: true, reason: 'ok' });

      return res.json({
        token,
        refreshToken,
        requiresMFA: false,
        unknownDevice,
        user: {
          id: user._id.toString(),
          username: user.username,
          role: user.role,
        },
      });
    } catch (err2) {
      console.error('Login error:', err2.message);
      return res.status(500).json({
        error: { code: 'SERVER_ERROR', message: 'Login failed.', status: 500 },
      });
    }
  })(req, res, next);
});

// ─── POST /api/auth/verify-otp ───────────────────────────────────────────────
router.post('/verify-otp', async (req, res) => {
  try {
    const { userId, otp } = req.body;

    const user = await User.findById(userId);
    if (!user || !user.totpSecret) {
      return res.status(401).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'User not found or MFA not configured.',
          status: 401,
        },
      });
    }

    const verified = speakeasy.totp.verify({
      secret: user.totpSecret,
      encoding: 'base32',
      token: otp,
      window: 10,
    });

    if (!verified) {
      return res.status(401).json({
        error: {
          code: 'AUTH_INVALID_CREDENTIALS',
          message: 'Invalid OTP.',
          status: 401,
        },
      });
    }

    const { token, refreshToken } = await issueSession(user, req);

    return res.json({
      token,
      refreshToken,
      verified: true,
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('OTP verify error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'OTP verification failed.', status: 500 },
    });
  }
});

// ─── POST /api/auth/refresh ──────────────────────────────────────────────────
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'Refresh token required.',
          status: 401,
        },
      });
    }

    let payload;
    try {
      payload = jwt.verify(refreshToken, process.env.REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'Invalid refresh token.',
          status: 401,
        },
      });
    }

    // Check Redis for stored refresh token
    const redis = getRedis();
    const stored = await redis.get(`refresh:${payload.id}`);
    if (!stored || stored !== refreshToken) {
      return res.status(401).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'Refresh token has been invalidated.',
          status: 401,
        },
      });
    }

    // Find user for fresh claims
    const user = await User.findById(payload.id);
    if (!user) {
      return res.status(401).json({
        error: {
          code: 'AUTH_UNAUTHORIZED',
          message: 'User not found.',
          status: 401,
        },
      });
    }

    const token = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    await redis.setex(`session:${user._id}`, 24 * 60 * 60, token);
    await threatEngine.bindSessionIp(user._id.toString(), req.ip);

    return res.json({ token });
  } catch (err) {
    console.error('Refresh error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Token refresh failed.', status: 500 },
    });
  }
});

// ─── POST /api/auth/logout ──────────────────────────────────────────────────
router.post('/logout', authMiddleware, async (req, res) => {
  try {
    const redis = getRedis();
    await redis.del(`session:${req.user._id}`);
    await redis.del(`refresh:${req.user._id}`);

    return res.json({ success: true });
  } catch (err) {
    console.error('Logout error:', err.message);
    return res.status(500).json({
      error: { code: 'SERVER_ERROR', message: 'Logout failed.', status: 500 },
    });
  }
});

module.exports = router;
