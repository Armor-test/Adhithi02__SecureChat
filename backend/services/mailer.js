const nodemailer = require('nodemailer');

function isSmtpConfigured() {
  const hasSmtp =
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS;
  const hasGmail =
    process.env.EMAIL_USER && process.env.EMAIL_PASS;
  return Boolean(hasSmtp || hasGmail);
}

function isMfaEnabled() {
  if (process.env.MFA_ENABLED === 'false') return false;
  if (process.env.MFA_ENABLED === 'true') return isSmtpConfigured();
  // Default: MFA on when mail can be sent
  return isSmtpConfigured();
}

function createTransport() {
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  return null;
}

/** Seeded admin and other dev-only addresses cannot receive real mail. */
function isNonDeliverableEmail(email) {
  const e = (email || '').toLowerCase();
  return (
    e.endsWith('.local') ||
    e.endsWith('@localhost') ||
    e === 'admin@securechat.local'
  );
}

function logOtpToConsole(email, otp, reason) {
  console.log('\n══════════════════════════════════════════════════');
  console.log(`  SecureChat login OTP (${reason})`);
  console.log(`  Account: ${email}`);
  console.log(`  Code:    ${otp}`);
  console.log('  (Valid ~5 minutes — enter on the login screen)');
  console.log('══════════════════════════════════════════════════\n');
}

async function sendMfaEmail(email, otp) {
  const transporter = createTransport();
  const nonDeliverable = isNonDeliverableEmail(email);
  const forwardTo = process.env.ADMIN_OTP_EMAIL || process.env.SMTP_USER || process.env.EMAIL_USER;

  // Always print for .local / seeded admin — there is no real mailbox
  if (nonDeliverable || process.env.OTP_LOG_CONSOLE === 'true') {
    logOtpToConsole(
      email,
      otp,
      nonDeliverable ? 'dev account — no real inbox' : 'OTP_LOG_CONSOLE enabled'
    );
  }

  if (nonDeliverable) {
    if (transporter && forwardTo && forwardTo.toLowerCase() !== email.toLowerCase()) {
      await transporter.sendMail({
        from:
          process.env.SMTP_FROM ||
          process.env.EMAIL_USER ||
          '"SecureChat" <noreply@securechat.local>',
        to: forwardTo,
        subject: `[SecureChat] Admin login code for ${email}`,
        text: `Login code for ${email}: ${otp}\n\nThis account uses a non-deliverable @securechat.local address. Codes are also printed in the backend terminal.`,
      });
      console.log(`  OTP also sent to ${forwardTo} (ADMIN_OTP_EMAIL / SMTP_USER)\n`);
    }
    return;
  }

  if (!transporter) {
    if (process.env.NODE_ENV !== 'production') {
      logOtpToConsole(email, otp, 'SMTP not configured');
      return;
    }
    throw new Error('SMTP not configured. Set SMTP_* or EMAIL_USER/EMAIL_PASS in .env');
  }

  await transporter.sendMail({
    from:
      process.env.SMTP_FROM ||
      process.env.EMAIL_USER ||
      '"SecureChat" <noreply@securechat.local>',
    to: email,
    subject: 'Your SecureChat login code',
    text: `Your one-time login code is: ${otp}\n\nIt expires in about 5 minutes. If you did not request this, ignore this email.`,
  });
}

module.exports = {
  isSmtpConfigured,
  isMfaEnabled,
  isNonDeliverableEmail,
  sendMfaEmail,
};
