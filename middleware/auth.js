const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Session = require('../models/Session');
const User = require('../models/User');
const { hmacDigest } = require('../services/crypto');

if (process.env.NODE_ENV === 'production' && ((process.env.JWT_SECRET || '').length < 32 || (process.env.DELIVERY_OTP_SECRET || '').length < 32 ||
    process.env.JWT_SECRET === process.env.DELIVERY_OTP_SECRET)) {
  throw new Error('FATAL: Set distinct JWT_SECRET and DELIVERY_OTP_SECRET of at least 32 characters.');
}
const JWT_SECRET = process.env.JWT_SECRET || require('crypto').randomBytes(48).toString('hex');

async function authenticate(token) {
  const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
  if (payload.sid) {
    if (!await Session.exists({ _id: payload.sid, user: payload.id, revokedAt: null, expiresAt: { $gt: new Date() } })) return null;
  } else if (process.env.NODE_ENV !== 'test') return null;
  const user = await User.findById(payload.id);
  if (!user || payload.role !== user.role || user.isActive === false) return null;
  if (user.partnerApproved === false) {
    if (user.role !== 'restaurant' || !user.restaurantId) return null;
    const isRejected = await require('../models/Restaurant').exists({ _id: user.restaurantId, applicationStatus: 'rejected' });
    if (!isRejected) return null;
  }
  return user;
}

function readCookie(headers, name) {
  return headers.cookie?.split(/;\s*/).find(pair => pair.startsWith(name + '='))?.slice(name.length + 1);
}
function cookieOptions(req) {
  return { httpOnly: true, path: '/', sameSite: 'lax', secure: req.secure || process.env.NODE_ENV === 'production' };
}
function getToken(req) {
  const bearer = req.headers.authorization;
  return bearer?.startsWith('Bearer ') ? bearer.slice(7) : readCookie(req.headers, 'cn_session');
}
async function sendSession(req, res, user, status = 200) {
  let allowRejectedRestaurant = false;
  if (user.isActive && !user.partnerApproved && user.role === 'restaurant' && user.restaurantId) {
    allowRejectedRestaurant = Boolean(await require('../models/Restaurant').exists({ _id: user.restaurantId, applicationStatus: 'rejected' }));
  }
  if (!user.isActive || (!user.partnerApproved && !allowRejectedRestaurant)) return res.status(403).json({ message: 'Account unavailable.' });
  const maxAge = user.role === 'admin' ? 8 * 3600000 : 7 * 86400000;
  const refreshToken = crypto.randomBytes(32).toString('hex');
  const session = await Session.create({
    user: user.id,
    expiresAt: Date.now() + maxAge,
    refreshTokenHash: hmacDigest(refreshToken, 'refresh'),
    refreshExpiresAt: new Date(Date.now() + maxAge),
    device: (req.get('user-agent') || 'API client').slice(0, 180),
  });
  const token = signToken(user, session.id, maxAge / 1000);
  const browser = req.get('X-ChefNavi') || req.get('Origin');
  if (browser) {
    res.cookie('cn_session', token, { ...cookieOptions(req), maxAge });
    res.cookie('cn_refresh', refreshToken, { ...cookieOptions(req), maxAge });
  }
  return res.status(status).json({
    user: user.toSafeJSON(),
    token: browser ? undefined : token,
    refreshToken: browser ? undefined : refreshToken,
  });
}

function signToken(user, sid, expiresIn = '7d') {
  return jwt.sign({ id: user._id, role: user.role, sid }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn,
  });
}

async function requireAuth(req, res, next) {
  try {
    const token = getToken(req);
    if (!token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const user = await authenticate(token);
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been suspended.' });
    }
    req.user = user;
    req.sessionId = jwt.decode(token).sid;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = getToken(req);
    if (token) {
      const user = await authenticate(token);
      if (!user) return _res.status(401).json({ message: 'Session expired.' });
      req.user = user;
    }
  } catch {
    return _res.status(401).json({ message: 'Session expired.' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin privileges required.' });
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: `Access restricted to: ${roles.join(', ')}` });
    }
    next();
  };
}

module.exports = { readCookie, cookieOptions, getToken, sendSession, signToken, requireAuth, optionalAuth, requireAdmin, requireRole, authenticate, JWT_SECRET };
