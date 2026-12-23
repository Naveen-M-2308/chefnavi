const express = require('express');
const nodemailer = require('nodemailer');
const OTPVerification = require('../models/OTPVerification');
const User = require('../models/User');
const DeliveryPartner = require('../models/DeliveryPartner');
const { sendSession } = require('../middleware/auth');

const router = express.Router();
const { digest, consume } = require('../services/loginCodes');
router.use((req, res, next) => {
  const allowed = req.path.startsWith('/email/') ? ['customer', 'restaurant', 'delivery'] : ['customer'];
  if (!allowed.includes(req.body?.role ?? 'customer')) return res.status(403).json({ message: 'Use the correct login page.' });
  next();
});

router.post('/send', async (req, res) => {
  try {
    const { phone, role = 'customer' } = req.body;
    if (!phone || String(phone).trim().length < 8) {
      return res.status(400).json({ message: 'Valid phone number is required.' });
    }

    const cleanPhone = String(phone).trim();
    const otp = String(require('crypto').randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await OTPVerification.deleteMany({ phone: cleanPhone, role });
    await OTPVerification.create({ phone: cleanPhone, otp: digest({ phone: cleanPhone }, role, otp), role, expiresAt });

    const { VONAGE_API_KEY, VONAGE_API_SECRET, VONAGE_FROM_NAME } = process.env;
    if (VONAGE_API_KEY && VONAGE_API_SECRET) {
      const toPhone = (cleanPhone.startsWith('+') ? cleanPhone : `+91${cleanPhone}`).replace(/\D/g, '');
      const vonageRes = await fetch('https://rest.nexmo.com/sms/json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: VONAGE_API_KEY,
          api_secret: VONAGE_API_SECRET,
          to: toPhone,
          from: VONAGE_FROM_NAME || 'CHEFNAVI',
          text: `Your CHEFNAVI verification OTP is ${otp}. Valid for 5 minutes.`,
        }),
      });
      const vonageData = await vonageRes.json().catch(() => ({}));
      const msgStatus = vonageData?.messages?.[0]?.status;
      if (!vonageRes.ok || (msgStatus && msgStatus !== '0')) {
        return res.status(502).json({
          message: vonageData?.messages?.[0]?.['error-text'] || 'Failed to send Vonage SMS OTP.',
        });
      }
      return res.json({ message: 'OTP sent to your phone via Vonage SMS.' });
    }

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

    if (process.env.NODE_ENV === 'production' || process.env.ALLOW_LOCAL_SMS_OTP !== 'true' || !['localhost', '127.0.0.1', '[::1]'].includes(req.hostname)) {
      return res.status(503).json({ message: 'SMS service unavailable. Use email login.' });
    }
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
    const record = await consume({ phone: cleanPhone }, role, otp);

    if (!record) {
      return res.status(400).json({ message: 'Invalid or expired OTP.' });
    }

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

    return await sendSession(req, res, user);
  } catch (err) {
    res.status(500).json({ message: 'OTP verification failed.', error: err.message });
  }
});

// Email OTP: Send
router.post('/email/send', async (req, res) => {
  try {
    const { email, role = 'customer' } = req.body;
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ message: 'Valid email address is required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const otp = String(require('crypto').randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await OTPVerification.deleteMany({ email: cleanEmail, role });
    await OTPVerification.create({ email: cleanEmail, otp: digest({ email: cleanEmail }, role, otp), role, expiresAt });

    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (SMTP_USER && SMTP_PASS) {
      const transporter = nodemailer.createTransport({
        host: SMTP_HOST || 'smtp.gmail.com',
        port: Number(SMTP_PORT) || 587,
        secure: Number(SMTP_PORT) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      });

      await transporter.sendMail({
        from: `"CHEFNAVI" <${SMTP_USER}>`,
        to: cleanEmail,
        subject: 'Your CHEFNAVI Login OTP',
        text: `Your CHEFNAVI verification OTP is ${otp}. Valid for 5 minutes.`,
        html: `<p>Your <strong>CHEFNAVI</strong> verification OTP is:</p><h2>${otp}</h2><p>Valid for 5 minutes.</p>`,
      });

      return res.json({ message: 'OTP sent to your email address.' });
    }

    res.status(500).json({
      message: 'Email SMTP not configured. Add SMTP_USER and SMTP_PASS in .env to send Email OTP.',
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to send Email OTP.', error: err.message });
  }
});

// Email OTP: Verify
router.post('/email/verify', async (req, res) => {
  try {
    const { email, otp, role = 'customer', name } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const record = await consume({ email: cleanEmail }, role, otp);

    if (!record) {
      return res.status(400).json({ message: 'Invalid or expired Email OTP.' });
    }

    if (role !== 'customer') return res.json({ verified: true, verificationId: record._id });
    let user = await User.findOne({ email: cleanEmail });
    if (user && user.role !== 'customer') return res.status(403).json({ message: 'Use partner or admin login.' });
    if (!user) {
      user = await User.create({
        name: name?.trim() || cleanEmail.split('@')[0],
        email: cleanEmail,
        role,
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been suspended.' });
    }

    return await sendSession(req, res, user);
  } catch (err) {
    res.status(500).json({ message: 'Email OTP verification failed.', error: err.message });
  }
});

// Verify Firebase Phone Auth ID Token
router.post('/firebase', async (req, res) => {
  try {
    const { idToken, role = 'customer', name } = req.body;
    if (!idToken) {
      return res.status(400).json({ message: 'Firebase idToken is required.' });
    }

    const apiKey = process.env.VITE_FIREBASE_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ message: 'Firebase API key not configured on server.' });
    }

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    const lookupData = await lookupRes.json();
    const fbUser = lookupData?.users?.[0];
    if (!lookupRes.ok || !fbUser?.phoneNumber) {
      return res.status(401).json({ message: 'Invalid Firebase phone token.' });
    }

    const cleanPhone = fbUser.phoneNumber;
    let user = await User.findOne({ phone: cleanPhone, role });
    if (!user) {
      const safeEmail = `${role}.${cleanPhone.replace(/\D/g, '')}@phone.chefnavi.com`;
      user = await User.create({
        name: name?.trim() || `${role.toUpperCase()} User`,
        email: safeEmail,
        phone: cleanPhone,
        role,
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been suspended.' });
    }

    return await sendSession(req, res, user);
  } catch (err) {
    res.status(500).json({ message: 'Firebase phone verification failed.', error: err.message });
  }
});

module.exports = router;
