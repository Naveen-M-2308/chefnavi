const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const { optionalAuth } = require('../middleware/auth');
const Order = require('../models/Order');
const { search, fetchNearbyPois } = require('../services/geocoding');
const { point, latLng, destinationPoint } = require('../models/GeoPoint');
const { handler, check, requireOwner, liveStages } = require('../services/delivery');

const routeCache = new Map();

function encodePolyline6(coords) {
  let prevLat = 0;
  let prevLng = 0;
  let out = '';
  const encodeSigned = val => {
    let v = val < 0 ? ~(val << 1) : (val << 1);
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const [lng, lat] of coords) {
    const iLat = Math.round(lat * 1e6);
    const iLng = Math.round(lng * 1e6);
    encodeSigned(iLat - prevLat);
    encodeSigned(iLng - prevLng);
    prevLat = iLat;
    prevLng = iLng;
  }
  return out;
}

function osrmManeuverType(step) {
  const type = step?.maneuver?.type;
  const mod = step?.maneuver?.modifier || '';
  if (type === 'arrive') return 4;
  if (type === 'depart') return 1;
  if (type === 'roundabout' || type === 'rotary') return 25;
  if (type === 'fork') return mod.includes('left') ? 18 : 17;
  if (mod.includes('uturn')) return mod.includes('left') ? 12 : 11;
  if (mod.includes('sharp left')) return 13;
  if (mod.includes('slight left')) return 15;
  if (mod.includes('left')) return 14;
  if (mod.includes('sharp right')) return 10;
  if (mod.includes('slight right')) return 8;
  if (mod.includes('right')) return 9;
  return 2;
}

function osrmInstruction(step) {
  const type = step?.maneuver?.type || 'continue';
  const mod = step?.maneuver?.modifier ? ` ${step.maneuver.modifier}` : '';
  const road = step?.name ? ` onto ${step.name}` : '';
  if (type === 'depart') return `Head${mod || ' straight'}${road}`.trim();
  if (type === 'arrive') return 'Arrive at destination';
  if (type === 'roundabout' || type === 'rotary') return `Enter roundabout${road}`.trim();
  if (type === 'turn') return `Turn${mod}${road}`.trim();
  return `${type.charAt(0).toUpperCase() + type.slice(1)}${mod}${road}`.trim();
}

function osrmToValhallaTrip(route) {
  return {
    summary: {
      time: route.duration,
      length: route.distance / 1000,
    },
    legs: (route.legs || []).map(leg => {
      const coords = [];
      const maneuvers = [];
      for (const step of leg.steps || []) {
        const startIdx = coords.length;
        const stepCoords = step.geometry?.coordinates || [];
        for (let i = 0; i < stepCoords.length; i++) {
          if (i === 0 && coords.length > 0) continue;
          coords.push(stepCoords[i]);
        }
        maneuvers.push({
          type: osrmManeuverType(step),
          instruction: osrmInstruction(step),
          begin_shape_index: Math.min(startIdx, Math.max(0, coords.length - 1)),
        });
      }
      return {
        shape: encodePolyline6(coords.length ? coords : (route.geometry?.coordinates || [])),
        maneuvers,
      };
    }),
  };
}

router.use(rateLimit({ windowMs: 60000, max: 40, message: { message: 'Too many lookups. Please wait.' } }));

router.post('/search', optionalAuth, handler(async (req, res) => {
  check(!req.user || ['customer', 'restaurant', 'admin'].includes(req.user.role), 'Use a customer or kitchen account.', 403);
  const q = String(req.body.q || '').trim();
  const geo = point(req.body);
  check(geo || (q.length >= 3 && q.length <= 220), 'Enter a street, landmark, or city in Tamil Nadu.');
  const params = geo ? { lon: geo.coordinates[0], lat: geo.coordinates[1] } : { q };
  res.json({ places: await search(params, ['127.0.0.1', 'localhost'].includes(req.hostname)) });
}));

router.post('/pois', optionalAuth, handler(async (req, res) => {
  const { south, west, north, east } = req.body || {};
  res.json(await fetchNearbyPois({ south, west, north, east }));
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
    check(['delivery', 'admin', 'customer'].includes(req.user.role), 'Access denied.', 403);
  }
  check(['auto', 'pedestrian', 'motor_scooter'].includes(costing) && Array.isArray(locations) && [2, 3].includes(locations.length), 'Invalid routing request.');
  const stops = locations.map(location => {
    const { lat, lon } = location || {};
    check(point({ lat, lng: lon }), 'Invalid route point.');
    return { lat, lon };
  });

  const valhallaEndpoint = process.env.VALHALLA_URL;
  if (valhallaEndpoint) {
    const response = await fetch(valhallaEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Id': 'ChefNavi' },
      body: JSON.stringify({ locations: stops, costing, alternates: alternates === 2 ? 2 : 0, units: 'kilometers', language: 'en-US' }),
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    check(response?.ok, 'Routing failed. Retry later.', response?.status === 429 ? 429 : 503);
    return res.json(await response.json());
  }

  const cacheKey = `${costing}:${alternates === 2 ? 1 : 0}:${stops.map(s => `${s.lat.toFixed(4)},${s.lon.toFixed(4)}`).join(';')}`;
  const cached = routeCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 30000) {
    return res.json(cached.data);
  }

  const osrmBase = (process.env.OSRM_URL || 'https://router.project-osrm.org').replace(/\/$/, '');
  const profile = costing === 'pedestrian' ? 'foot' : 'driving';
  const coords = stops.map(s => `${s.lon},${s.lat}`).join(';');
  const osrmUrl = `${osrmBase}/route/v1/${profile}/${coords}?steps=true&overview=full&geometries=geojson&alternatives=${alternates === 2 ? 'true' : 'false'}`;
  let response = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetch(osrmUrl, {
      headers: { 'User-Agent': 'ChefNavi/1.0 (https://chefnavi.vercel.app)' },
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    if (response?.ok || response?.status === 429) break;
    if (attempt === 0) await new Promise(r => setTimeout(r, 800));
  }
  check(response?.ok, 'Routing failed. Retry later.', response?.status === 429 ? 429 : 503);
  const data = await response.json();
  check(data?.code === 'Ok' && Array.isArray(data.routes) && data.routes.length, 'No road route found between these points.', 503);

  const [primary, ...rest] = data.routes;
  const payload = {
    trip: osrmToValhallaTrip(primary),
    alternates: rest.map(r => ({ trip: osrmToValhallaTrip(r) })),
    provider: 'osrm',
  };
  if (routeCache.size >= 150) {
    const oldest = routeCache.keys().next().value;
    if (oldest !== undefined) routeCache.delete(oldest);
  }
  routeCache.set(cacheKey, { at: Date.now(), data: payload });
  res.json(payload);
}));

module.exports = router;
