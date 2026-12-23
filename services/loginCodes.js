const crypto = require('crypto');
const Verification = require('../models/OTPVerification');
const { JWT_SECRET } = require('../middleware/auth');

function digest(contact, role, otp) {
  return crypto.createHmac('sha256', JWT_SECRET).update(JSON.stringify(['login', role, contact, String(otp).trim()])).digest('hex');
}

async function consume(contact, role, otp) {
  const filter = { ...contact, role, verified: false, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } };
  const record = await Verification.findOneAndUpdate({ ...filter, otp: digest(contact, role, otp) }, { verified: true });
  if (!record) await Verification.updateOne(filter, { $inc: { attempts: 1 } });
  return record;
}
module.exports = { digest, consume };
