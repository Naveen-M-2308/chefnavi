const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');

/**
 * Recursively strips MongoDB operators ($-prefixed or dotted keys)
 * and dangerous script/javascript: payloads from request objects.
 */
function sanitizeValue(val) {
  if (typeof val === 'string') {
    return val
      .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
      .replace(/javascript\s*:/gi, '');
  }
  if (Array.isArray(val)) {
    return val.map(sanitizeValue);
  }
  if (val && typeof val === 'object') {
    const clean = {};
    for (const [key, v] of Object.entries(val)) {
      if (key.startsWith('$') || key.includes('.') || ['__proto__', 'constructor', 'prototype'].includes(key)) continue;
      clean[key] = sanitizeValue(v);
    }
    return clean;
  }
  return val;
}

function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    const sanitizedQuery = sanitizeValue(req.query);
    Object.keys(req.query).forEach((k) => delete req.query[k]);
    Object.assign(req.query, sanitizedQuery);
  }
  next();
}

function validateObjectId(req, res, next) {
  if (req.params.id && !mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid resource ID format.' });
  }
  next();
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  // GPS uploads and customer tracking may share a network. Keep their
  // 5-second polling from consuming each other's API allowance.
  keyGenerator: (req) => {
    if (req.method === 'PATCH' && /^\/delivery\/me\/(orders\/[^/]+\/)?location$/.test(req.path)) {
      return req.ip + ':rider-gps';
    }
    if (req.method === 'GET' && req.path.startsWith('/orders/track/')) return req.ip + ':order-tracking';
    return req.ip;
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please wait 15 minutes.' },
});

module.exports = {
  sanitizeInput,
  validateObjectId,
  escapeRegex,
  apiLimiter,
  authLimiter,
};
