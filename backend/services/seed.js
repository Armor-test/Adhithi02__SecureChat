const bcrypt = require('bcryptjs');
const speakeasy = require('speakeasy');
const User = require('../models/User');
const { isMfaEnabled } = require('./mailer');

/**
 * Seed an admin user if none exists.
 */
async function seedAdmin() {
  const existingAdmin = await User.findOne({ role: 'admin' });
  if (existingAdmin) {
    if (isMfaEnabled() && !existingAdmin.totpSecret) {
      const secret = speakeasy.generateSecret({
        name: 'SecureChat (admin@securechat.local)',
        length: 20,
      });
      existingAdmin.totpSecret = secret.base32;
      await existingAdmin.save();
      console.log('ℹ️  Admin MFA enabled (existing admin updated)');
    } else {
      console.log('ℹ️  Admin user already exists — skipping seed');
    }
    return;
  }

  const password = process.env.ADMIN_SEED_PASSWORD || 'Admin@1234';
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const seedFields = {
    username: 'admin',
    email: 'admin@securechat.local',
    passwordHash,
    salt,
    role: 'admin',
  };

  if (isMfaEnabled()) {
    const secret = speakeasy.generateSecret({
      name: 'SecureChat (admin@securechat.local)',
      length: 20,
    });
    seedFields.totpSecret = secret.base32;
  }

  await User.create(seedFields);

  const mfaNote = seedFields.totpSecret ? ' · MFA enabled (OTP emailed on login)' : '';
  console.log(`✅ Admin user seeded (admin@securechat.local)${mfaNote}`);
}

module.exports = { seedAdmin };
