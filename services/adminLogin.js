const nodemailer = require('nodemailer');
const crypto = require('crypto');
const OTP = require('../models/OTPVerification');
const { JWT_SECRET } = require('../middleware/auth');

const digest = (user, code) => crypto.createHmac('sha256', JWT_SECRET).update('admin/' + user.id + '/' + code).digest('hex');

async function secondFactor(req, res, user) {
  if (user.role !== 'admin' || (process.env.NODE_ENV !== 'production' && process.env.ADMIN_MFA_REQUIRED !== 'true')) return true;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_USER || !SMTP_PASS) {
    res.status(503).json({ message: 'Administrator verification requires configured email delivery.' });
    return false;
  }
  const selector = { role: 'admin', email: user.email };
  if (req.body.adminCode != null) {
    const used = await OTP.findOneAndUpdate({ ...selector, verified: false, otp: digest(user, req.body.adminCode),
      expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }, { verified: true });
    if (used) return true;
    await OTP.updateOne({ ...selector, verified: false }, { $inc: { attempts: 1 } });
    res.status(401).json({ message: 'Administrator code invalid or expired. Sign in again for a new code.' });
    return false;
  }
  const code = String(crypto.randomInt(100000, 1000000));
  await OTP.deleteMany(selector);
  const record = await OTP.create({ ...selector, otp: digest(user, code), expiresAt: Date.now() + 300000 });
  try {
    const mail = nodemailer.createTransport({ host: SMTP_HOST || 'smtp.gmail.com', port: Number(SMTP_PORT) || 587,
      secure: Number(SMTP_PORT) === 465, requireTLS: true, auth: { user: SMTP_USER, pass: SMTP_PASS } });
    await mail.sendMail({ from: SMTP_USER, to: user.email, subject: 'CHEFNAVI admin sign-in',
      text: 'Your administrator sign-in code is ' + code + '. It expires in 5 minutes. Do not share it.' });
  } catch {
    await OTP.deleteOne({ _id: record.id });
    res.status(503).json({ message: 'Could not send the administrator code.' });
    return false;
  }
  res.status(202).json({ adminCodeRequired: true });
  return false;
}
module.exports = secondFactor;
