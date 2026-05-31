const bcrypt = require('bcryptjs');
const User = require('../models/User');

/**
 * Seed an admin user if none exists.
 */
async function seedAdmin() {
  const existingAdmin = await User.findOne({ role: 'admin' });
  if (existingAdmin) {
    console.log('ℹ️  Admin user already exists — skipping seed');
    return;
  }

  const password = process.env.ADMIN_SEED_PASSWORD || 'Admin@1234';
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  await User.create({
    username: 'admin',
    email: 'admin@securechat.local',
    passwordHash,
    salt,
    role: 'admin',
  });

  console.log('✅ Admin user seeded (admin@securechat.local)');
}

module.exports = { seedAdmin };
