#!/usr/bin/env node
/**
 * Enable email MFA (TOTP secret) for existing users.
 *
 * Usage:
 *   node scripts/enable-mfa.js                    # all users missing totpSecret
 *   node scripts/enable-mfa.js admin@securechat.local
 *   node scripts/enable-mfa.js --email user@test.com
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const speakeasy = require('speakeasy');
const User = require('../models/User');
const { isMfaEnabled, isSmtpConfigured } = require('../services/mailer');

async function main() {
  const args = process.argv.slice(2).filter((a) => a !== '--email');
  const emailArg = args[0];

  if (!isSmtpConfigured()) {
    console.error('❌ SMTP not configured. Set SMTP_* or EMAIL_USER/EMAIL_PASS in backend/.env first.');
    process.exit(1);
  }

  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/securechat';
  await mongoose.connect(uri);

  const query = emailArg
    ? { email: emailArg.toLowerCase() }
    : { $or: [{ totpSecret: null }, { totpSecret: '' }] };

  const users = await User.find(query);

  if (users.length === 0) {
    console.log(emailArg ? `No user found for ${emailArg}` : 'No users need MFA enabled.');
    await mongoose.disconnect();
    return;
  }

  for (const user of users) {
    const secret = speakeasy.generateSecret({
      name: `SecureChat (${user.email})`,
      length: 20,
    });
    user.totpSecret = secret.base32;
    await user.save();
    console.log(`✅ MFA enabled for ${user.email} (${user.username})`);
  }

  console.log(`\nDone. ${users.length} user(s) updated. MFA is ${isMfaEnabled() ? 'active' : 'inactive'} at runtime.`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
