// Temporary, single-rider rehearsal. This process never connects to the store database.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const express = require('express');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const bcrypt = require('bcryptjs');
const token = () => crypto.randomBytes(24).toString('base64url');
const home = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'ChefNavi', 'Mobile');
const port = Number(process.env.MOBILE_TEST_PORT || 5194);
const session = path.join(home, 'session-' + port + '.json');
const expires = Date.now() + 8 * 3600000;
const keys = { rider: token(), desk: token() };
const cookies = { rider: token(), desk: token() };
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chefnavi-ride-'));
fs.mkdirSync(home, { recursive: true });

async function main() {
  const { build } = await import('vite');
  await build({
    configFile: false, envDir: false, publicDir: false, logLevel: 'error',
    esbuild: { jsx: 'automatic' },
    define: {
      'import.meta.env.VITE_MAP_PROVIDER': JSON.stringify('open'),
      'import.meta.env.VITE_VALHALLA_URL': JSON.stringify('https://valhalla1.openstreetmap.de/route'),
      'import.meta.env.VITE_SOCKET_URL': 'undefined',
      'import.meta.env.VITE_GOOGLE_MAPS_API_KEY': 'undefined',
    },
    build: { outDir: directory, cssCodeSplit: false, rollupOptions: {
      input: path.resolve('src/mobileTest.jsx'),
      output: { entryFileNames: 'ride.js', assetFileNames: 'assets/[name][extname]' },
    } },
  });
  const db = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  Object.assign(process.env, { NODE_ENV: 'test', MONGO_URI: db.getUri(), JWT_SECRET: token(), DELIVERY_OTP_SECRET: token(),
    RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '', SMTP_USER: '', SMTP_PASS: '', CORS_ORIGIN: 'http://127.0.0.1:' + port });
  // No call to the normal startup seeder. All test identities exist only in this disposable db.
  const { app } = require('../server');
  const { signToken } = require('../middleware/auth');
  const { handler, check } = require('../services/delivery');
  const { fresh } = require('../services/dispatch');
  const { changed, attach } = require('../services/realtime');
  const { point, distance } = require('../models/GeoPoint');
  const Partner = require('../models/DeliveryPartner');
  const User = require('../models/User');
  const Restaurant = require('../models/Restaurant');
  const Dish = require('../models/Dish');
  const Order = require('../models/Order');
  const { Offer } = require('../models/Dispatch');
  await mongoose.connect(db.getUri());
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const rider = new Partner({ name: 'Test rider', phone: 'TEST', status: 'Offline', vehicleType: 'Bike' });
  const login = { email: 'rider@trip.test', password: token() };
  const user = await User.create({ name: rider.name, email: login.email, role: 'delivery', deliveryPartnerId: rider.id,
    partnerApproved: true, passwordHash: await bcrypt.hash(login.password, 12) });
  rider.user = user._id;
  await rider.save();
  const shop = await Restaurant.create({ name: 'Test kitchen', address: 'Pickup pin', branchCode: 'TEST', phone: 'TEST' });
  const menu = await Dish.create({ restaurant: shop.id, name: 'Test lunch', category: 'Lunch', slug: 'test-meal',
    description: 'Practice delivery', image: 'test', price: 120 });
  const kitchen = signToken(await User.create({ role: 'restaurant', name: 'Test kitchen', email: 'shop@trip.test', restaurantId: shop.id }));
  const customer = signToken(await User.create({ role: 'customer', name: 'Test customer', email: 'customer@trip.test' }));
  const internal = http.createServer(app);
  await new Promise(resolve => internal.listen(0, '127.0.0.1', resolve));
  async function request(auth, method, url, body) {
    const response = await fetch('http://127.0.0.1:' + internal.address().port + '/api' + url, {
      method, headers: { 'Content-Type': 'application/json', Authorization: auth ? 'Bearer ' + auth : '' },
      body: body && JSON.stringify(body),
    });
    const result = await response.json();
    check(response.ok, result.message || 'Try again.', response.status);
    return result;
  }

  const site = express();
  const hostFile = path.join(home, 'host-' + port + '.txt');
  function trusted(req) {
    if (Date.now() >= expires) return false;
    const host = req.headers.host;
    const local = host === '127.0.0.1:' + port || host === 'localhost:' + port;
    if (!local) {
      try {
        if (!host || host !== fs.readFileSync(hostFile, 'utf8').trim() || req.headers['x-forwarded-proto'] !== 'https') return false;
      } catch { return false; }
    }
    return !req.headers.origin || req.headers.origin === (local ? 'http://' : 'https://') + host;
  }
  const has = (req, role) => (req.headers.cookie || '').split(/;\s*/).includes('ride_' + role + '=' + cookies[role]);
  site.disable('x-powered-by');
  site.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self' wss://"+ (req.headers.host || 'localhost') +" https://valhalla1.openstreetmap.de https://tiles.openfreemap.org https://tile.openstreetmap.org; worker-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'" });
    if (!trusted(req)) return res.sendStatus(404);
    next();
  });
  site.get('/open/:role/:key', (req, res) => {
    const { role, key } = req.params;
    if (!Object.hasOwn(keys, role) || key !== keys[role]) return res.sendStatus(404);
    res.cookie('ride_' + role, cookies[role], { httpOnly: true, secure: req.headers['x-forwarded-proto'] === 'https',
      sameSite: 'lax', maxAge: expires - Date.now() });
    res.redirect(303, '/' + role);
  });
  site.use((req, res, next) => {
    if (has(req, 'rider') || has(req, 'desk')) return next();
    res.status(404).send('Open the private ChefNavi test link.');
  });
  site.get(['/rider', '/desk'], (req, res) => {
    if (!has(req, req.path.slice(1))) return res.sendStatus(403);
    res.type('html').send('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>ChefNavi · Test delivery</title><link rel="stylesheet" href="/assets/style.css"></head><body><div id="root"></div><script type="module" src="/ride.js"></script></body></html>');
  });
  site.post('/ride-login', handler(async (req, res) => {
    check(has(req, 'rider'), 'Open the rider link.', 403);
    const result = await request(null, 'POST', '/delivery/login', login);
    res.cookie('cn_session', result.token, { httpOnly: true, sameSite: 'strict',
      secure: req.headers['x-forwarded-proto'] === 'https', maxAge: expires - Date.now() });
    res.json({ user: result.user });
  }));
  site.use('/api', (req, res, next) => {
    if (!has(req,'rider') || !/^\/(auth\/(me|logout)|delivery\/me\/(dashboard|location|status|orders\/[a-f\d]{24}(\/(accept|decline|reject|issues))?))$/.test(req.path)) return res.sendStatus(403);
    delete req.headers.origin;
    delete req.headers['x-forwarded-for'];
    next();
  });
  site.use((req, res, next) => req.path.startsWith('/api/') ? app(req,res) : next());
  site.use('/field', (req, res, next) => has(req, 'desk') ? next() : res.sendStatus(403), express.json({ limit: '3kb' }));
  const current = () => Order.findOne().sort({ createdAt: -1 });
  site.get('/field/state', handler(async (_req, res) => {
    const [person, order] = await Promise.all([Partner.findById(rider.id), current()]);
    const online = person.status !== 'Offline' && person.lastFix > new Date(Date.now() - 90000);
    const state = { online, location: online ? person.location : null, lastFix: person.lastFix, earnings: person.earnings };
    if (order) {
      const offer = await Offer.findOne({ order: order.id, rider: person.id, round: order.dispatchRound });
      const assigned = Boolean(order.deliveryPartner?.partnerId);
      const completed = order.status === 'Delivered';
      const tracking = ['On the Way','Arrived at Customer'].includes(order.deliveryStatus) ?
        (await request(customer, 'GET', '/orders/track/' + order.orderNumber)).order : null;
      state.order = { number: order.orderNumber, stage: order.deliveryStatus, completed, assigned,
        pickup: order.pickupLocation.coordinates, drop: order.deliveryLocation.coordinates,
        pickupCode: assigned && !completed ? order.pickupOtp : undefined, deliveryCode: tracking?.deliveryOtp,
        canRefresh: Boolean(tracking && !tracking.deliveryOtp),
        canResend: !assigned && offer && (offer.state !== 'sent' || +offer.expiresAt <= Date.now()) };
    }
    res.json(state);
  }));
  let pending = false;
  site.post('/field/send', handler(async (req,res) => {
    check(!pending, 'Sending in progress.', 409);
    pending = true;
    try {
      const person = await Partner.findById(rider.id);
      check(fresh(person), 'Go online on the rider phone with a recent GPS fix.', 409);
      const previous = await current();
      if (previous && previous.status !== 'Delivered') {
        check(!previous.deliveryPartner?.partnerId, 'Finish the current trip.', 409);
        const old = await Offer.findOne({ order: previous.id, rider: rider.id, round: previous.dispatchRound });
        check(old && (old.state !== 'sent' || +old.expiresAt <= Date.now()), 'Offer still open.', 409);
        previous.dispatchRound++;
        await previous.save();
        changed(previous);
      } else {
        const { pickup, drop } = req.body;
        const a = point(pickup), b = point(drop);
        check(a && b && distance(a,b) > 25 && distance(a,person.geo) > 25, 'Pick two distinct stops at least 25 m apart and away from the rider.');
        check(distance(a,person.geo) <= 30000, 'Pickup needs to be within 30 km.');
        shop.pickupLocation = { lat: pickup.lat, lng: pickup.lng };
        await shop.save();
        const { order } = await request(customer, 'POST', '/orders', { clientOrderId: token(), items: [{ dishId: menu.id, quantity: 1 }],
          customerInfo: { name: 'Test customer', phone: 'TEST', notes: 'Practice only. No money to collect.' },
          deliveryLocation: { ...b, confirmed: true, houseNumber: 'Test', street: 'Drop pin', area: 'Test trip', city: 'Selected destination', postalCode: '000000' },
          paymentMethod: 'COD' });
        for (const status of ['Preparing', 'Out for Delivery']) {
          await request(kitchen, 'PATCH', '/restaurants/me/orders/' + order._id, { status });
        }
      }
      res.json({ sent: true });
    } finally { pending = false; }
  }));
  site.post('/field/refresh', handler(async (_req, res) => {
    const order = await current();
    check(order, 'No active trip.', 404);
    if (order.deliveryStatus === 'Reached Restaurant') await request(kitchen, 'POST', '/restaurants/me/orders/' + order.id + '/pickup-otp/refresh', {});
    else await request(customer, 'POST', '/orders/' + order.id + '/otp', {});
    res.json({ updated: true });
  }));
  site.use(express.static(directory, { index: false, redirect: false, dotfiles: 'deny' }));
  const server = http.createServer(site);
  const io = attach(server, true);
  io.engine.use((req, _res, next) => trusted(req) && has(req,'rider') ? next() : next(new Error('Private ride')));
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve));
  fs.writeFileSync(session, JSON.stringify({ port, pid: process.pid, expires, rider: '/open/rider/' + keys.rider,
    desk: '/open/desk/' + keys.desk, directory }), { mode: 0o600 });
  console.log('Test server ready on loopback. Session file ' + session);
  async function stop() {
    await io.close();
    internal.close();
    await mongoose.disconnect();
    await db.stop();
    process.exit(0);
  }
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  if (process.send) process.on('message', message => { if (message === 'stop') stop(); });
  setTimeout(stop, expires - Date.now());
}
main().catch(err => { console.error(err.name, err.message); process.exit(1); });
