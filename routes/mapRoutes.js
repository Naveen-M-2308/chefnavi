const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { optionalAuth } = require('../middleware/auth');
const Order = require('../models/Order');
const { search } = require('../services/geocoding');
const { point, latLng, destinationPoint } = require('../models/GeoPoint');
const { handler, check, requireOwner, liveStages } = require('../services/delivery');

router.use(rateLimit({ windowMs: 60000, max: 40, message: { message: 'Too many lookups. Please wait.' } }));
router.post('/search', optionalAuth, handler(async (req, res) => {
  check(!req.user || ['customer', 'restaurant', 'admin'].includes(req.user.role), 'Use a customer or kitchen account.', 403);
  const q = String(req.body.q || '').trim();
  const geo = point(req.body);
  check(geo || (q.length >= 4 && q.length <= 220), 'Enter a street and city.');
  const params = geo ? { lon: geo.coordinates[0], lat: geo.coordinates[1] } : { q };
  res.json({ places: await search(params, ['127.0.0.1', 'localhost'].includes(req.hostname)) });
}));

router.post('/route', optionalAuth, handler(async (req, res) => {
  let { locations, costing, alternates } = req.body;
  if (!req.user) {
    check(req.get('X-Order-Token') && typeof req.body.orderNumber === 'string', 'Order authorization required.', 401);
    const order = await Order.findOne({ orderNumber: req.body.orderNumber }).select('+guestHash');
    requireOwner(req, order);
    const destination = latLng(destinationPoint(order));
    check(order.status === 'Out for Delivery' && liveStages.includes(order.deliveryStatus) &&
      point(order.riderLocation) && destination, 'Waiting for live tracking.', 409);
    // A guest can route only the current leg of their own order.
    locations = [order.riderLocation, destination].map(p => ({ lat: p.lat, lon: p.lng }));
    costing = 'motor_scooter';
    alternates = 0;
  } else {
    check(['delivery','admin','customer'].includes(req.user.role), 'Access denied.', 403);
  }
  const endpoint = process.env.VALHALLA_URL;
  check(endpoint, 'Routing endpoint unavailable.', 503);
  check(['auto', 'pedestrian', 'motor_scooter'].includes(costing) && Array.isArray(locations) && [2,3].includes(locations.length), 'Invalid routing request.');
  const stops = locations.map(location => {
    const { lat, lon } = location || {};
    check(point({ lat, lng: lon }), 'Invalid route point.');
    return { lat, lon };
  });
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Client-Id': 'ChefNavi' },
    body: JSON.stringify({ locations: stops, costing, alternates: alternates === 2 ? 2 : 0, units: 'kilometers', language: 'en-US' }),
    signal: AbortSignal.timeout(15000) }).catch(() => null);
  check(response?.ok, 'Routing failed. Retry later.', response?.status === 429 ? 429 : 503);
  res.json(await response.json());
}));
module.exports = router;
