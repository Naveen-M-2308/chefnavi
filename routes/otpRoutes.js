const express = require('express');
const OTPVerification = require('../models/OTPVerification');
const User = require('../models/User');
const DeliveryPartner = require('../models/DeliveryPartner');
const { signToken } = require('../middleware/auth');

const router = express.Router();

router.post('/send', async (req, res) => {
  try {
    const { phone, role = 'customer' } = req.body;
    if (!phone || String(phone).trim().length < 8) {
      return res.status(400).json({ message: 'Valid phone number is required.' });
    }

    const cleanPhone = String(phone).trim();
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await OTPVerification.deleteMany({ phone: cleanPhone, role });
    await OTPVerification.create({ phone: cleanPhone, otp, role, expiresAt });

    const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER } = process.env;
    if (
      TWILIO_ACCOUNT_SID &&
      TWILIO_AUTH_TOKEN &&
      TWILIO_PHONE_NUMBER &&
      !TWILIO_PHONE_NUMBER.includes('X')
    ) {
      const toPhone = cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone.replace(/\D/g, '')}`;
      const params = new URLSearchParams({
        To: toPhone,
        From: TWILIO_PHONE_NUMBER,
        Body: `Your CHEFNAVI verification OTP is ${otp}. Valid for 5 minutes.`,
      });
      const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
      const smsRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        }
      );
      if (!smsRes.ok) {
        const errData = await smsRes.json().catch(() => ({}));
        return res.status(502).json({ message: errData.message || 'Failed to send SMS OTP.' });
      }
      return res.json({ message: 'OTP sent to your phone number via SMS.' });
    }

    // Fallback when Twilio env vars are not configured yet
    res.json({
      message: 'OTP generated (configure Twilio env vars for real SMS).',
      devOtp: otp,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to send OTP.', error: err.message });
  }
});

router.post('/verify', async (req, res) => {
  try {
    const { phone, otp, role = 'customer', name } = req.body;
    if (!phone || !otp) {
      return res.status(400).json({ message: 'Phone and OTP are required.' });
    }

    const cleanPhone = String(phone).trim();
    const record = await OTPVerification.findOne({
      phone: cleanPhone,
      otp: String(otp).trim(),
      role,
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

    record.verified = true;
    await record.save();

    let user = await User.findOne({ phone: cleanPhone, role });
    if (!user) {
      const safeEmail = `${role}.${cleanPhone.replace(/\D/g, '')}@phone.chefnavi.com`;
      user = await User.create({
        name: name?.trim() || `${role.toUpperCase()} User`,
        email: safeEmail,
        phone: cleanPhone,
        role,
      });

      if (role === 'delivery') {
        const partner = await DeliveryPartner.create({
          name: user.name,
          phone: cleanPhone,
          user: user._id,
          status: 'Available',
        });
        user.deliveryPartnerId = partner._id;
        await user.save();
      }
    }

    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been suspended.' });
    }

    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    res.status(500).json({ message: 'OTP verification failed.', error: err.message });
  }
});

module.exports = router;
