const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { connectDB } = require('./config/db');
const { seedDatabase } = require('./seed');
const { sanitizeInput, apiLimiter, authLimiter } = require('./middleware/security');

const authRoutes = require('./routes/authRoutes');
const dishRoutes = require('./routes/dishRoutes');
const orderRoutes = require('./routes/orderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const otpRoutes = require('./routes/otpRoutes');
const restaurantRoutes = require('./routes/restaurantRoutes');
const deliveryRoutes = require('./routes/deliveryRoutes');
const customerRoutes = require('./routes/customerRoutes');
const razorpayRoutes = require('./routes/razorpayRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const production = process.env.NODE_ENV === 'production';
const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const ALLOWED_ORIGINS = [
  ...(process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim()),
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : null,
].filter(origin => origin && (!production || origin.startsWith('https://')));
if (!production) ALLOWED_ORIGINS.push(localOrigin);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        frameSrc: ["'self'", 'https://www.openstreetmap.org'],
      },
    },
  })
);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (production && !req.secure) return res.status(403).json({ message: 'HTTPS required.' });
  const origin = req.get('origin');
  if (origin && !(ALLOWED_ORIGINS.includes(origin) || (!production && localOrigin.test(origin)))) {
    return res.status(403).json({ message: 'Origin not allowed.' });
  }
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && (origin || /(?:^|;\s*)cn_(session|guest_)/.test(req.headers.cookie || '')) &&
      req.get('X-ChefNavi') !== '1') return res.status(403).json({ message: 'Refresh the page before submitting.' });
  if (production) {
    const json = res.json.bind(res);
    res.json = data => {
      if (data && typeof data === 'object') delete data.error;
      return json(data);
    };
  }
  const routeGroup = req.path.split('/')[1];
  res.once('finish', () => {
    if (!req.route || req.method === 'OPTIONS' || req.method === 'GET' ||
        (!['auth','otp','admin','restaurants','create-order','verify-payment','razorpay','orders','customer','delivery'].includes(routeGroup)
          && res.statusCode < 400) || req.route.path === '/quote' ||
        (routeGroup === 'delivery' && req.path.endsWith('/location') && res.statusCode < 400)) return;
    const entry = { actor: req.user?._id, role: req.user?.role, method: req.method,
      route: routeGroup + ':' + String(req.route.path), resource: req.params?.id, status: res.statusCode };
    if (entry.status >= 400 && ['verify-payment','razorpay','admin'].includes(routeGroup)) {
      console.warn('[security] Review rejected request', entry.route, entry.status);
    }
    require('./models/AuditEvent').record(entry);
  });
  next();
});
app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.post('/api/razorpay/webhook', express.raw({ type: 'application/json', limit: '256kb' }), razorpayRoutes.webhook);
app.use(express.json({ limit: '512kb' }));
app.use(sanitizeInput);
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.json({
    status: 'ok',
    service: 'CHEFNAVI API',
    db: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health/ready', async (_req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await ensureReady();
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ status: 'unavailable', db: 'disconnected' });
    }
    res.json({ status: 'ready', db: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'unavailable', db: 'disconnected' });
  }
});

app.use('/api/auth', (req,res,next) => req.method === 'GET' || req.path.startsWith('/logout') ? next() : authLimiter(req,res,next), authRoutes);
app.use('/api/otp', authLimiter, otpRoutes);
app.use('/api/dishes', dishRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/maps', require('./routes/mapRoutes'));
app.use('/api/customer', customerRoutes);
app.use('/api', razorpayRoutes);

app.use((err, _req, res, _next) => {
  console.error('[CHEFNAVI API Error]', err.name || 'Error');
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(err.status).json({ message: 'Invalid request body.' });
  res.status(500).json({ message: 'Internal server error.' });
});

function createServer() {
  const server = require('http').createServer(app);
  server.io = require('./services/realtime').attach(server, ALLOWED_ORIGINS);
  return server;
}
let readyPromise = null;
function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDB();
      if (!production) {
        await Promise.all([require('./models/CheckoutAttempt').init(), require('./models/Session').init(), require('./models/Order').init(), require('./models/DeliveryPartner').init(),
          require('./models/Restaurant').init(), require('./models/Dispatch').Offer.init()]);
        await seedDatabase();
      }
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

if (require.main === module) {
  ensureReady()
    .then(() => {
      createServer().listen(PORT, () => {
        console.log(`[CHEFNAVI API] Listening on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('[CHEFNAVI API] Failed to start:', err.name);
      process.exit(1);
    });
}

module.exports = { app, ensureReady, createServer };
