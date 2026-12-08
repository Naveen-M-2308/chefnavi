const express = require('express');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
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

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    res.status(500).json({ message: 'Registration failed.', error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Your account has been suspended. Contact support.' });
    }

    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    res.status(500).json({ message: 'Login failed.', error: err.message });
  }
});

router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ message: 'Google credential token is required.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(401).json({ message: 'Unable to verify Google account.' });
    }

    const email = payload.email.toLowerCase().trim();
    let user = await User.findOne({ email });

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

    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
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
    if (!accessToken || !endpoint) {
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

    const token = signToken(user);
    res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    res.status(500).json({ message: 'Truecaller authentication failed.', error: err.message });
  }
});

module.exports = router;
