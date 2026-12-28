const rad = x => x * Math.PI / 180;
function distance(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function bearing(a, b) {
  const d = rad(b.lng - a.lng);
  return (Math.atan2(Math.sin(d) * Math.cos(rad(b.lat)),
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(d)) * 180 / Math.PI + 360) % 360;
}
function check(ok, message) {
  if (!ok) throw Object.assign(new Error(message), { status: 400 });
}
function validateFix(input, previous, now = Date.now()) {
  const { lat, lng, accuracy, timestamp, heading, speed } = input;
  check([lat, lng, accuracy, timestamp].every(Number.isFinite) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 &&
    (lat !== 0 || lng !== 0), 'Invalid GPS reading.');
  check(accuracy >= 0 && accuracy <= 75, 'GPS accuracy must be within 75 m.');
  check(timestamp <= now + 5000 && timestamp > now - 60000, 'Get a fresh GPS reading.');
  const seconds = previous ? (timestamp - previous.timestamp) / 1000 : 0;
  const delta = previous ? distance(previous, input) : 0;
  check(!previous || seconds > 0 || (seconds === 0 && !delta), 'Outdated GPS reading.');
  const kph = seconds > 0 ? 3.6 * delta / seconds : 0;
  check(kph <= 140 && (speed == null || (Number.isFinite(speed) && speed >= 0 && speed * 3.6 <= 140)),
    'GPS jump detected. Waiting for another fix.');
  const course = Number.isFinite(heading) && heading >= 0 && heading < 360 ? heading :
    delta >= 3 ? bearing(previous, input) : previous?.heading || 0;
  return { lat, lng, accuracy, timestamp, heading: course, speedKmh: speed == null ? kph : speed * 3.6, delta };
}

function cell(point) {
  const row = Math.round(point.lat * 111195 / 30);
  return row + ',' + Math.round(point.lng * Math.cos(rad(row * 30 / 111195)) * 111195 / 30);
}
const memo = new Map();
const stats = { hits: 0, misses: 0, fallbacks: 0 };
function cachedRoute(key, load) {
  const now = Date.now();
  const entry = memo.get(key);
  if (entry && entry.expires > now) { stats.hits++; return entry.value; }
  stats.misses++;
  if (memo.size >= 512) memo.delete(memo.keys().next().value);
  const value = Promise.resolve().then(load).catch(err => {
    if (memo.get(key)?.value === value) memo.delete(key);
    throw err;
  });
  memo.set(key, { value, expires: now + 20000 });
  return value;
}
async function routeBetween(from, to, base = process.env.OSRM_URL || 'https://router.project-osrm.org') {
  const a = { lat: from.lat, lng: from.lng }, b = { lat: to.lat, lng: to.lng };
  const direct = distance(a, b);
  const result = await cachedRoute('track/' + base + '/' + cell(a) + '/' + b.lat + ',' + b.lng, async () => {
    try {
      if (direct < 15 || !base) throw new Error('Direct distance');
      const url = base.replace(/\/$/, '') + '/route/v1/driving/' + a.lng + ',' + a.lat + ';' + b.lng + ',' + b.lat;
      const response = await fetch(url + '?overview=full&geometries=geojson', {
        signal: AbortSignal.timeout(5000), headers: { 'User-Agent': 'ChefNavi live delivery/1.0' },
      });
      if (!response.ok) throw new Error('Router unavailable');
      const route = (await response.json()).routes?.[0];
      if (!route?.geometry?.coordinates?.length || !Number.isFinite(route.duration) || !Number.isFinite(route.distance)) throw new Error('No route');
      return { path: route.geometry.coordinates.map(([lng, lat]) => ({ lng, lat })), meters: route.distance, seconds: route.duration };
    } catch {
      stats.fallbacks++;
      return null;
    }
  });
  // Always use exact endpoints, even when a nearby request reused the cached road geometry.
  return result ? { ...result, directMeters: direct, path: [a, ...result.path, b], estimated: false } :
    { path: [a, b], meters: direct, seconds: direct / 6, estimated: true };
}
function cacheStats() {
  return { ...stats, entries: [...memo.values()].filter(e => e.expires > Date.now()).length };
}
module.exports = { distance, bearing, validateFix, cell, cachedRoute, routeBetween, cacheStats };
