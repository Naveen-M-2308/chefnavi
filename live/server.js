const express = require('express');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Server } = require('socket.io');
const { connect, expect } = require('./database');
const { routeBetween, cacheStats, distance } = require('../services/telemetry');

function sample(path, gap = 14) {
  const steps = [path[0]];
  let left = gap;
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i], length = distance(a,b);
    for (; left <= length && steps.length < 12000; left += gap) {
      steps.push({ lat: a.lat + (b.lat - a.lat) * left / length, lng: a.lng + (b.lng - a.lng) * left / length });
    }
    left -= length;
    if (steps.length >= 12000) throw Object.assign(new Error('This route is too long for the simulator.'), { status: 400 });
  }
  steps.push(path.at(-1));
  return steps;
}
const coord = ({lat, lng}) => ({lat, lng});
function createLive({ filename, routerURL, riderKey = '', geocoder = process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org' }) {
  const db = connect(filename);
  const app = express();
  const server = http.createServer(app);
  const runs = new Map();
  const errors = new Map();
  const isLocal = req => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') &&
    !req.headers['x-forwarded-host'] && !req.headers['x-forwarded-for'] && !req.headers['x-forwarded-proto'] && !req.headers.forwarded;
  const expires = Date.now() + 8 * 3600000;
  const rideCookie = require('node:crypto').randomBytes(32).toString('hex');
  const canPair = req => Date.now() < expires && riderKey.length >= 32 && req.headers['x-forwarded-proto'] === 'https';
  const paired = req => canPair(req) && (req.headers.cookie || '').split(/;\s*/).includes('cn_live_ride=' + rideCookie);
  const allowed = req => (isLocal(req) || paired(req)) &&
    (!req.headers.origin || req.headers.origin === (isLocal(req) ? 'http://' : 'https://') + req.headers.host);
  const io = new Server(server, { allowRequest: (req, cb) => cb(null, allowed(req)), serveClient: false });
  io.on('connection',socket=>{
    if (isLocal(socket.request)) return;
    const timer=setTimeout(()=>socket.disconnect(true),Math.max(0,expires-Date.now()));
    socket.once('disconnect',()=>clearTimeout(timer));
  });
  app.disable('x-powered-by');
  app.use((req,res,next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff', 'Permissions-Policy': 'geolocation=(self), microphone=(), camera=()' });
    if (req.path === '/pair' && canPair(req) && req.query.key === riderKey) {
      res.cookie('cn_live_ride', rideCookie, { secure: true, httpOnly: true, sameSite: 'strict', maxAge: expires-Date.now() });
      return res.redirect('/driver');
    }
    if (!allowed(req) || (req.method !== 'GET' && req.get('X-ChefNavi') !== '1')) return res.sendStatus(403);
    if (!isLocal(req) && !req.path.startsWith('/assets/') && req.path !== '/driver' &&
      !['/api/restaurants','/api/route'].includes(req.path) &&
      !(/^\/api\/orders(\/CN-[A-F0-9]+(\/(status|location))?)?$/.test(req.path) && req.query.role === 'driver' &&
        !(req.path === '/api/orders' && req.method === 'POST'))) return res.sendStatus(403);
    next();
  });
  app.use(express.json({ limit: '20kb' }));
  const wrap = fn => (req,res,next) => Promise.resolve().then(() => fn(req,res)).catch(next);
  const announce = id => io.emit('update', { id });
  const role = req => {
    expect(['customer','restaurant','driver','ops'].includes(req.query.role),'Choose a workspace.');
    return req.query.role;
  };
  const position = o => {
    const restaurant = db.pickupFor(o);
    const pickup = ['placed','accepted','preparing','heading_to_restaurant','arrived_at_restaurant'].includes(o.status);
    const fix = db.last(o.id);
    return { from: fix ? coord(fix) : { lat: restaurant.lat - 0.0022, lng: restaurant.lng + 0.0012 },
      to: coord(pickup ? restaurant : o), pickup };
  };
  app.get('/api/restaurants', (_req,res) => res.json(db.shops));
  app.get('/api/orders', wrap((req,res) => {
    const who = role(req);
    const rows = db.list(who).filter(o => isLocal(req) || !['placed','accepted','delivered'].includes(o.status));
    res.json(rows);
  }));
  app.post('/api/orders', wrap((req,res) => {
    const id = db.create(req.body);
    announce(id);
    res.status(201).json({ id });
  }));
  app.get('/api/orders/:id', wrap((req,res) => {
    const o = db.order(req.params.id);
    if (!isLocal(req)) expect(!['placed','accepted','delivered'].includes(o.status), 'No active trip.', 403);
    const data = db.view(o, role(req), true);
    if (req.query.role === 'restaurant') delete data.trail;
    res.json({ ...data, simulating: runs.has(o.id), simulationError: errors.get(o.id) });
  }));
  app.post('/api/orders/:id/status', wrap((req,res) => {
    const { id } = req.params;
    const { status } = req.body;
    const kitchen = ['accepted','preparing'].includes(status);
    expect(role(req) === (kitchen ? 'restaurant' : 'driver'), 'Wrong workspace.', 403);
    expect(!runs.has(id), 'Wait for the rider to reach the pin.', 409);
    db.action(id,status,req.body);
    announce(id);
    res.json({ id, status: db.order(id).status });
  }));
  app.post('/api/orders/:id/location', wrap((req,res) => {
    expect(role(req) === 'driver', 'Rider access required.',403);
    const { id } = req.params;
    expect(!runs.has(id), 'Simulation is active.',409);
    db.location(id,req.body);
    announce(id);
    res.json({ status: db.order(id).status });
  }));
  function stop(id) {
    const run = runs.get(id);
    if (run) clearTimeout(run.timer);
    runs.delete(id);
    announce(id);
  }
  app.post('/api/orders/:id/simulate', wrap(async (req,res) => {
    const { id } = req.params;
    expect(role(req) === 'driver', 'Rider access required.',403);
    const o = db.order(id);
    if (req.body.stop) { stop(id); return res.json({ stopped:true }); }
    const leg = ['heading_to_restaurant', 'arrived_at_restaurant'].includes(o.status)
      ? ['heading_to_restaurant','arrived_at_restaurant'] : ['on_the_way','arriving'];
    expect(!runs.has(id) && leg.includes(o.status), 'Choose an active leg.',409);
    expect(db.last(id)?.source !== 'gps', 'Real GPS is active on this order.',409);
    const scale = [1,4,16].includes(req.body.scale) ? req.body.scale : 4;
    const run = {};
    errors.delete(id);
    runs.set(id,run);
    announce(id);
    try {
      const { from,to } = position(o);
      const route = await routeBetween(from,to,routerURL);
      const points = sample(route.path);
      let index = 0, timestamp = db.last(id)?.timestamp || Date.now() - 2000;
      const tick = () => {
        if (runs.get(id) !== run) return;
        try {
          if (!leg.includes(db.order(id).status)) return stop(id);
          const p = points[index++];
          timestamp += 2000;
          db.location(id, { ...p, accuracy: 5, timestamp }, true);
          if (index === points.length) return stop(id);
          announce(id);
          run.timer = setTimeout(tick, 2000 / scale);
        } catch (err) { errors.set(id, err.status ? err.message : 'Trip interrupted. Try again.'); stop(id); }
      };
      tick();
      res.json({ estimated: route.estimated });
    } catch(err) { stop(id); throw err; }
  }));
  app.get('/api/route', wrap(async (req,res) => {
    const o = db.order(req.query.order);
    const { from,to,pickup } = position(o);
    expect(req.query.role !== 'restaurant' || pickup,'Pickup complete.',403);
    expect(isLocal(req) || !['placed','accepted','delivered'].includes(o.status),'Choose an active trip.',403);
    res.json(await routeBetween(from,to,routerURL));
  }));
  app.get('/api/ops/summary', (_req,res) => {
    res.json({ ...db.summary(), cache: cacheStats(), sockets: io.engine.clientsCount,
      active: db.list('ops').filter(o => o.status !== 'delivered') });
  });
  const addresses = new Map();
  let nextLookup = 0;
  app.get('/api/geocode', wrap(async (req,res) => {
    const q = String(req.query.q || '').trim();
    const lat = Number(req.query.lat), lon = Number(req.query.lng);
    expect(q ? q.length >= 3 && q.length <= 160 : Math.abs(lat) <= 90 && Math.abs(lon) <= 180, 'Check the address.');
    const url = new URL((q ? 'search' : 'reverse'), geocoder.replace(/\/?$/, '/'));
    url.search = new URLSearchParams({ format:'jsonv2',addressdetails:1,'accept-language':'en',
      ...(q ? { q, countrycodes:'in',limit:5 } : { lat,lon }) });
    const key = url.toString();
    if (addresses.has(key)) return res.json(addresses.get(key));
    const wait = Math.max(0, nextLookup - Date.now());
    expect(wait < 3000, 'Address search is busy. Retry in a moment.',429);
    nextLookup = Date.now() + wait + 1100;
    if (wait) await new Promise(resolve => setTimeout(resolve,wait));
    const response = await fetch(url,{ signal:AbortSignal.timeout(6500), headers:{'User-Agent':'ChefNavi tracking rehearsal/1.0'} });
    expect(response.ok,'Address service is unavailable. Enter your address manually.',503);
    const data = await response.json();
    const result = (q ? data : [data]).filter(p=>p.display_name).map(p=>({lat:+p.lat,lng:+p.lon,address:p.display_name}));
    if (addresses.size >= 150) addresses.delete(addresses.keys().next().value);
    addresses.set(key,result);
    res.json(result);
  }));
  app.use('/api',(_req,res)=>res.sendStatus(404));
  const bundle = path.resolve(__dirname, '../build/live');
  app.use(express.static(bundle, { index: false }));
  app.get(['/','/driver','/restaurant','/ops','/track'], (_req,res)=>res.sendFile(path.join(bundle,'index.html')));
  app.use((err,_req,res,_next) => res.status(err.status || 500).json({ message: err.status ? err.message : 'Request failed. Please retry.' }));
  return { server, db, close: async () => {
    for (const id of runs.keys()) stop(id);
    server.closeAllConnections();
    await io.close();
    db.close();
  } };
}
if (require.main === module) {
  const folder = path.join(os.homedir(), '.chefnavi', 'live-practice');
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const app = createLive({ filename:path.join(folder,'tracking.db'), riderKey:process.env.LIVE_RIDER_KEY });
  const port = Number(process.env.LIVE_PORT || 5186);
  app.server.listen(port,'127.0.0.1',()=>console.log('CHEFNAVI practice running at http://127.0.0.1:' + port));
  process.once('SIGINT',()=>app.close());
  process.once('SIGTERM',()=>app.close());
}
module.exports = { createLive, sample };
