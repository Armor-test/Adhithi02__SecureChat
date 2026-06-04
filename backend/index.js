require('dotenv').config();

const express = require('express');
const http = require('http');
const helmet = require('helmet');
const cors = require('cors');
const mongoose = require('mongoose');
const passport = require('passport');

const { connectRedis } = require('./services/redis');
const { seedAdmin } = require('./services/seed');
const { initSocket } = require('./sockets/index');

// Route modules
const authRoutes = require('./routes/auth');
const messagesRoutes = require('./routes/messages');
const threatsRoutes = require('./routes/threats');
const usersRoutes = require('./routes/users');
const simulateRoutes = require('./routes/simulate');
const demoRoutes = require('./routes/demo');

const app = express();
const server = http.createServer(app);

// ─── Global middleware ──────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(passport.initialize());
app.set('trust proxy', 1);

// ─── Mount routes ───────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/threats', threatsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/simulate', simulateRoutes);
app.use('/api/demo', demoRoutes);

// ─── Health check ───────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// ─── Global error handler ──────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  return res.status(500).json({
    error: {
      code: 'SERVER_ERROR',
      message: 'An unexpected error occurred.',
      status: 500,
    },
  });
});

// ─── Startup ────────────────────────────────────────────────────────────────
(async () => {
  try {
    const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/securechat';
    const PORT = process.env.PORT || 5000;

    // Connect MongoDB
    await mongoose.connect(MONGO_URI);
    console.log('✅ MongoDB connected');

    // Connect Redis
    await connectRedis();
    console.log('✅ Redis connected');

    // Seed admin user
    await seedAdmin();

    // Initialise Socket.io (after threat engine deps are ready)
    const io = initSocket(server);
    app.set('io', io); // make io available to route handlers

    // Start server
    server.listen(PORT, () => {
      console.log(`🚀 SecureChat backend running on port ${PORT}`);
    });
  } catch (err) {
    console.error('❌ Startup failed:', err);
    process.exit(1);
  }
})();
