const express = require('express');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { sendSession, requireAuth, cookieOptions, getToken, authenticate } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const Session = require('../models/Session');
const { handler } = require('../services/delivery');
router.get('/session', handler(async (req, res) => {
  const token = getToken(req);
  let user;
  try { if (token) user = await authenticate(token); }
  catch (err) { if (!['JsonWebTokenError','TokenExpiredError'].includes(err.name)) throw err; }
  if (token && !user) res.clearCookie('cn_session', cookieOptions(req));
  res.json({ user: user?.toSafeJSON() || null });
}));
router.get('/sessions', requireAuth, handler(async (req, res) => {
  const sessions = await Session.find({ user: req.user.id, expiresAt: { $gt: new Date() } }).select('device createdAt expiresAt').sort('-createdAt');
  res.json({ sessions: sessions.map(s => ({ device: s.device, createdAt: s.createdAt, expiresAt: s.expiresAt, current: s.id === req.sessionId })) });
}));
router.post(['/logout','/logout-all'], requireAuth, handler(async (req, res) => {
  const all = req.path === '/logout-all';
  await Session.deleteMany({ user: req.user.id, ...(!all && { _id: req.sessionId || null }) });
  require('../services/realtime').disconnect(all ? 'user:' + req.user.id : 'session:' + req.sessionId);
  res.clearCookie('cn_session', cookieOptions(req));
  res.json({ success: true });
}));

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' || !name.trim() || !email.trim()) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Password must be at least 8 characters and at most 72 bytes.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      phone: phone || '',
      address: address || '',
    });

    return await sendSession(req, res, user, 201);
  } catch (err) {
    res.status(500).json({ message: 'Registration failed.', error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Your account has been suspended. Contact support.' });
    }
    if (user.role === 'delivery' && user.partnerApproved === false) {
      return res.status(403).json({ message: 'Your partner account is pending Admin approval.' });
    }
    if (user.role === 'restaurant' && user.partnerApproved === false) {
      const rest = user.restaurantId
        ? await require('../models/Restaurant').findById(user.restaurantId).select('applicationStatus rejectionReason')
        : null;
      if (rest?.applicationStatus !== 'rejected') {
        return res.status(403).json({ message: 'Your partner account is pending Admin approval.' });
      }
    }
    if (req.body.portal && req.body.portal !== user.role) return res.status(403).json({ message: 'Use the correct login page.' });
    if (!await require('../services/adminLogin')(req, res, user)) return;
    if (user.role === 'delivery') return res.status(403).json({ message: 'Sign in through Delivery Partner.' });

    return await sendSession(req, res, user);
  } catch (err) {
    res.status(500).json({ message: 'Login failed.', error: err.message });
  }
});

router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!process.env.GOOGLE_CLIENT_ID) return res.status(503).json({ message: 'Google sign-in is unavailable.' });
    if (!credential) {
      return res.status(400).json({ message: 'Google credential token is required.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified || !payload.sub) {
      return res.status(401).json({ message: 'Unable to verify Google account.' });
    }

    const email = payload.email.toLowerCase().trim();
    let user = await User.findOne({ email });
    if (user?.googleId && user.googleId !== payload.sub) return res.status(403).json({ message: 'Google account does not match.' });
    if (user && user.role !== 'customer') return res.status(403).json({ message: 'Use the partner or admin login.' });

    if (!user) {
      user = await User.create({
        name: payload.name || email.split('@')[0],
        email,
        googleId: payload.sub,
        avatar: payload.picture || '',
        role: 'customer',
      });
    } else {
      if (user.isActive === false) {
        return res.status(403).json({ message: 'Your account has been suspended. Contact support.' });
      }
      if (!user.googleId) user.googleId = payload.sub;
      if (!user.avatar && payload.picture) user.avatar = payload.picture;
      await user.save();
    }

    return await sendSession(req, res, user);
  } catch (err) {
    res.status(401).json({ message: 'Google authentication failed.', error: err.message });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

router.post('/truecaller', async (req, res) => {
  try {
    const { accessToken, endpoint, role = 'customer' } = req.body;
    if (role !== 'customer' || !accessToken || !endpoint || !/^https:\/\/([\w-]+\.)*truecaller\.com\//i.test(endpoint)) {
      return res.status(400).json({ message: 'Truecaller accessToken and endpoint are required.' });
    }

    const tcRes = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const profile = await tcRes.json().catch(() => ({}));
    const rawPhone = profile?.phoneNumbers?.[0] || profile?.phoneNumber;
    if (!tcRes.ok || !rawPhone) {
      return res.status(401).json({ message: 'Unable to verify Truecaller profile.' });
    }

    const cleanPhone = String(rawPhone).startsWith('+') ? String(rawPhone) : `+${rawPhone}`;
    const fullName =
      [profile?.name?.first, profile?.name?.last].filter(Boolean).join(' ') || 'Truecaller User';

    let user = await User.findOne({ phone: cleanPhone, role });
    if (!user) {
      const safeEmail = `${role}.${cleanPhone.replace(/\D/g, '')}@truecaller.chefnavi.com`;
      user = await User.create({
        name: fullName,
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
    res.status(500).json({ message: 'Truecaller authentication failed.', error: err.message });
  }
});

module.exports = router;
