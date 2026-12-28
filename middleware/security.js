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

function createStore(prefix, windowMs) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return undefined;
  const endpoint = url.replace(/\/$/, '') + '/pipeline';
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  return {
    async increment(key) {
      const fullKey = `cn:rl:${prefix}:${key}`;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify([['INCR', fullKey], ['PTTL', fullKey]]),
          signal: AbortSignal.timeout(1500),
        });
        if (!res.ok) throw new Error('Upstash error');
        const data = await res.json();
        const totalHits = Number(data?.[0]?.result) || 1;
        let ttl = Number(data?.[1]?.result);
        if (ttl < 0) {
          ttl = windowMs;
          await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify([['PEXPIRE', fullKey, windowMs]]),
            signal: AbortSignal.timeout(1500),
          }).catch(() => {});
        }
        return { totalHits, resetTime: new Date(Date.now() + ttl) };
      } catch {
        return { totalHits: 1, resetTime: new Date(Date.now() + windowMs) };
      }
    },
    async decrement(key) {
      await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify([['DECR', `cn:rl:${prefix}:${key}`]]),
        signal: AbortSignal.timeout(1500),
      }).catch(() => {});
    },
    async resetKey(key) {
      await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify([['DEL', `cn:rl:${prefix}:${key}`]]),
        signal: AbortSignal.timeout(1500),
      }).catch(() => {});
    },
  };
}

const gpsUpload = req => req.method === 'PATCH' && /^\/delivery\/me\/(orders\/[^/]+\/)?location$/.test(req.path);
const trackingRead = req => req.method === 'GET' && req.path.startsWith('/orders/track/');
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: req => gpsUpload(req) || trackingRead(req) ? 450 : 300,
  store: createStore('api', 15 * 60 * 1000),
  // GPS uploads and customer tracking may share a network. Keep their
  // frequent updates from consuming each other's API allowance.
  keyGenerator: (req) => {
    if (gpsUpload(req)) {
      return req.ip + ':rider-gps';
    }
    if (trackingRead(req)) return req.ip + ':order-tracking';
    return req.ip;
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  store: createStore('auth', 15 * 60 * 1000),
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
