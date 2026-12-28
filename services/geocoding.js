const mongoose = require('mongoose');
const { point } = require('../models/GeoPoint');
const { check } = require('./delivery');

const TAMIL_NADU_BOUNDS = { minLat: 8.0, maxLat: 13.65, minLng: 76.2, maxLng: 80.4 };
const NOMINATIM_UA = 'ChefNavi/1.0 (https://chefnavi.vercel.app; contact@chefnavi.vercel.app)';
const CACHE_TTL_MS = 15 * 60 * 1000;
const DB_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const POI_CACHE_TTL_MS = 5 * 60 * 1000;

const geocodeCache = new Map();
const poiCache = new Map();
let nominatimNextAt = 0;
let nominatimQueue = Promise.resolve();
let overpassNextAt = 0;
let dbIndexReady = false;

const normalize = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function isWithinTamilNadu(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= TAMIL_NADU_BOUNDS.minLat && lat <= TAMIL_NADU_BOUNDS.maxLat &&
    lng >= TAMIL_NADU_BOUNDS.minLng && lng <= TAMIL_NADU_BOUNDS.maxLng;
}

function isTamilNaduAdmin(address = {}) {
  const iso = String(address['ISO3166-2-lvl4'] || '').toUpperCase();
  if (iso) return iso === 'IN-TN';
  const state = String(address.state || '');
  return !state || /tamil\s*nadu|தமிழ்நாடு/i.test(state);
}

function getCached(map, key, ttl) {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > ttl) {
    map.delete(key);
    return null;
  }
  return hit.value;
}

function setCached(map, key, value, max = 250) {
  if (map.size >= max) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, { at: Date.now(), value });
}

function dbReady() {
  return mongoose.connection?.readyState === 1 && mongoose.connection?.db;
}

async function getSharedGeocodeCache(cacheKey) {
  const mem = getCached(geocodeCache, cacheKey, CACHE_TTL_MS);
  if (mem) return mem;
  if (!dbReady()) return null;
  try {
    const doc = await mongoose.connection.db.collection('geocode_cache').findOne({ _id: cacheKey });
    if (doc && Array.isArray(doc.places) && (Date.now() - new Date(doc.createdAt).getTime()) < DB_CACHE_TTL_MS) {
      setCached(geocodeCache, cacheKey, doc.places);
      return doc.places;
    }
  } catch { /* fallback to upstream */ }
  return null;
}

async function setSharedGeocodeCache(cacheKey, places) {
  setCached(geocodeCache, cacheKey, places);
  if (!dbReady() || !places.length) return;
  try {
    const col = mongoose.connection.db.collection('geocode_cache');
    if (!dbIndexReady) {
      dbIndexReady = true;
      col.createIndex({ createdAt: 1 }, { expireAfterSeconds: 86400 }).catch(() => {});
    }
    await col.updateOne(
      { _id: cacheKey },
      { $set: { places, createdAt: new Date() } },
      { upsert: true }
    );
  } catch { /* non-fatal cache write */ }
}

async function acquireNominatimSlot() {
  if (dbReady()) {
    try {
      const col = mongoose.connection.db.collection('provider_throttles');
      const now = Date.now();
      const res = await col.findOneAndUpdate(
        { _id: 'nominatim' },
        [
          {
            $set: {
              nextAt: {
                $add: [
                  { $max: [{ $ifNull: ['$nextAt', now] }, now] },
                  1150,
                ],
              },
            },
          },
        ],
        { upsert: true, returnDocument: 'before' }
      );
      const prevNext = res?.nextAt ?? now;
      const wait = Math.max(0, prevNext - now);
      if (wait > 0 && wait <= 10000) await new Promise(r => setTimeout(r, wait));
      return;
    } catch { /* fallback to process queue */ }
  }
  await new Promise(resolve => {
    nominatimQueue = nominatimQueue.then(async () => {
      const wait = Math.max(0, nominatimNextAt - Date.now());
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      nominatimNextAt = Date.now() + 1100;
      resolve();
    }).catch(resolve);
  });
}

function mapNominatimItem(item, isQuery) {
  const lat = Number(item?.lat);
  const lng = Number(item?.lon);
  const geo = point({ lat, lng });
  const a = item?.address || {};
  if (!geo || !isWithinTamilNadu(lat, lng) || !isTamilNaduAdmin(a)) return null;
  const buildingName = item.name && item.name !== a.road && item.name !== a.city && item.name !== a.state
    ? item.name : (a.building || a.amenity || a.hospital || a.hotel || a.shop || '');
  const village = a.suburb || a.neighbourhood || a.village || a.hamlet || a.residential || '';
  const city = a.city || a.town || a.municipality || a.county || village || '';
  const street = a.road || a.pedestrian || a.footway || a.street || village || '';
  const district = a.state_district || a.county || '';
  const state = a.state || '';
  const postalCode = a.postcode || '';
  const houseNumber = a.house_number || '';
  const formattedAddress = item.display_name || [...new Set([
    houseNumber, isQuery ? buildingName : '', street, village, city, district, state, postalCode,
  ].filter(Boolean))].join(', ');
  return {
    ...geo,
    houseNumber,
    buildingName,
    street,
    village,
    area: village,
    city,
    taluk: a.county || '',
    district,
    state,
    postalCode,
    country: a.country || 'India',
    placeId: item.place_id ? `osm:${item.osm_type || 'n'}:${item.osm_id || item.place_id}` : '',
    formattedAddress,
    provider: 'nominatim',
  };
}

function scorePlaceMatch(place, rawQuery) {
  const tokens = String(rawQuery || '').toLowerCase().split(/[\s,]+/).filter(t => t.length >= 3);
  if (!tokens.length) return 0;
  const hay = [place.formattedAddress, place.district, place.taluk, place.city, place.village, place.postalCode]
    .filter(Boolean).join(' ').toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (hay.includes(t)) score += 2;
  }
  if (place.postalCode && tokens.includes(String(place.postalCode))) score += 4;
  return score;
}

async function fetchNominatimWithRetry(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, {
      headers: { 'User-Agent': NOMINATIM_UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    }).catch(() => null);
    if (response?.status === 429) return response;
    if (response?.ok) return response;
    if (attempt === 0 && (!response || response.status >= 500)) {
      await new Promise(r => setTimeout(r, 1200));
      continue;
    }
    return response;
  }
  return null;
}

async function searchNominatim(params) {
  const base = (process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/, '');
  const pinMatch = params.q ? String(params.q).trim().match(/^(6\d{5})(?:\s*,\s*tamil\s*nadu(?:\s*,\s*india)?)?$/i) : null;
  const pinOnly = pinMatch?.[1] || '';
  const cacheKey = params.q
    ? `q:${(pinOnly || String(params.q).trim()).toLowerCase()}`
    : `r:${Number(params.lat).toFixed(5)},${Number(params.lon).toFixed(5)}`;
  const cached = await getSharedGeocodeCache(cacheKey);
  if (cached) return cached;

  const isPublic = base.includes('nominatim.openstreetmap.org');
  if (isPublic) await acquireNominatimSlot();

  const url = new URL(base + (params.q ? '/search' : '/reverse'));
  const qs = {
    format: 'jsonv2',
    addressdetails: '1',
    'accept-language': 'en',
    ...(pinOnly ? {
      postalcode: pinOnly,
      countrycodes: 'in',
      limit: '5',
    } : params.q ? {
      q: params.q,
      countrycodes: 'in',
      viewbox: `${TAMIL_NADU_BOUNDS.minLng},${TAMIL_NADU_BOUNDS.maxLat},${TAMIL_NADU_BOUNDS.maxLng},${TAMIL_NADU_BOUNDS.minLat}`,
      bounded: '1',
      limit: '8',
    } : {
      lat: String(params.lat),
      lon: String(params.lon),
      zoom: '18',
    }),
  };
  url.search = new URLSearchParams(qs);
  const response = await fetchNominatimWithRetry(url);
  if (response?.status === 429) {
    check(false, 'Address lookup is temporarily busy. Please wait a moment and try again.', 429);
  }
  check(response?.ok, 'Address lookup unavailable. Confirm the pin and enter your address.', 503);
  const data = await response.json();
  const list = Array.isArray(data) ? data : [data];
  let places = list.map(item => mapNominatimItem(item, Boolean(params.q))).filter(Boolean);
  if (pinOnly && places.length && !places[0].area && !places[0].street) {
    try {
      const [lng, lat] = places[0].coordinates;
      const rev = await searchNominatim({ lat, lon: lng });
      if (rev.length) {
        const areaPlace = rev[0];
        places = [{
          ...areaPlace,
          coordinates: places[0].coordinates,
          area: areaPlace.area || areaPlace.village || areaPlace.city || areaPlace.district || '',
          village: areaPlace.village || areaPlace.city || '',
          postalCode: pinOnly,
          formattedAddress: areaPlace.formattedAddress || `${places[0].city || places[0].district}, ${pinOnly}`,
        }, ...places.slice(1)];
      }
    } catch { /* keep postcode centroid if reverse fails */ }
  }
  if (params.q && places.length > 1) {
    places = places
      .map((p, idx) => ({ p, s: scorePlaceMatch(p, params.q), idx }))
      .sort((a, b) => (b.s - a.s) || (a.idx - b.idx))
      .map(x => x.p)
      .slice(0, 5);
  }
  if (places.length) await setSharedGeocodeCache(cacheKey, places);
  return places;
}

async function search(params, allowDemo = false) {
  if (!params.q && Number.isFinite(Number(params.lat)) && Number.isFinite(Number(params.lon))) {
    check(isWithinTamilNadu(Number(params.lat), Number(params.lon)), 'Delivery is currently available only within Tamil Nadu.', 422);
  }
  const photonBase = process.env.PHOTON_URL || '';
  if (!photonBase) {
    return searchNominatim(params);
  }
  const url = new URL(photonBase.replace(/\/$/, '') + (params.q ? '/api/' : '/reverse/'));
  url.search = new URLSearchParams({ ...params, limit: 5, lang: 'en' });
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!response?.ok && allowDemo) return searchNominatim(params);
  check(response?.ok, 'Address lookup unavailable. Confirm the pin and enter your address.', 503);
  const data = await response.json();
  return (data.features || []).flatMap(feature => {
    const p = feature.properties;
    const geo = point({ coordinates: feature.geometry?.coordinates });
    if (!geo || !p) return [];
    const village = p.village || p.locality || p.suburb || p.district || '';
    const city = p.city || p.town || p.village || p.county || '';
    const street = p.street || (p.osm_key === 'highway' ? p.name : '') || village;
    return [{
      ...geo,
      houseNumber: p.housenumber || '',
      buildingName: p.name && p.name !== street ? p.name : '',
      street,
      village,
      area: village,
      city,
      taluk: p.county || '',
      district: p.state_district || '',
      state: p.state || '',
      postalCode: p.postcode || '',
      formattedAddress: [...new Set([p.housenumber, params.q ? p.name : '', street, village, city, p.county, p.state, p.postcode].filter(Boolean))].join(', '),
      provider: 'photon',
    }];
  });
}

function classifyPoi(tags = {}) {
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') return 'hospital';
  if (tags.amenity === 'pharmacy') return 'pharmacy';
  if (tags.tourism === 'hotel' || tags.tourism === 'guest_house' || tags.tourism === 'hostel') return 'hotel';
  if (tags.amenity === 'restaurant' || tags.amenity === 'cafe' || tags.amenity === 'fast_food') return 'restaurant';
  if (tags.shop) return 'shop';
  if (tags.amenity === 'bank' || tags.amenity === 'atm') return 'bank';
  if (tags.amenity === 'fuel') return 'fuel';
  if (tags.amenity === 'school' || tags.amenity === 'college' || tags.amenity === 'university') return 'education';
  if (tags.highway === 'bus_stop' || tags.amenity === 'bus_station' || tags.railway === 'station' || tags.railway === 'halt') return 'transit';
  if (tags.amenity === 'place_of_worship') return 'worship';
  if (tags.amenity === 'police' || tags.amenity === 'townhall') return 'civic';
  if (tags.leisure === 'park') return 'park';
  return 'landmark';
}

async function fetchNearbyPois(bbox) {
  const s = Number(bbox?.south);
  const w = Number(bbox?.west);
  const n = Number(bbox?.north);
  const e = Number(bbox?.east);
  if (![s, w, n, e].every(Number.isFinite) || s >= n || w >= e || !isWithinTamilNadu((s + n) / 2, (w + e) / 2)) {
    return { pois: [], cached: false, degraded: false };
  }
  const latSpan = Math.min(0.035, n - s);
  const lngSpan = Math.min(0.035, e - w);
  const cLat = (s + n) / 2;
  const cLng = (w + e) / 2;
  const cs = Number((cLat - latSpan / 2).toFixed(4));
  const cn = Number((cLat + latSpan / 2).toFixed(4));
  const cw = Number((cLng - lngSpan / 2).toFixed(4));
  const ce = Number((cLng + lngSpan / 2).toFixed(4));

  const gridKey = `${cs.toFixed(3)},${cw.toFixed(3)},${cn.toFixed(3)},${ce.toFixed(3)}`;
  const cached = getCached(poiCache, gridKey, POI_CACHE_TTL_MS);
  if (cached) return { pois: cached, cached: true, degraded: false };

  if (Date.now() < overpassNextAt) {
    return { pois: [], cached: false, degraded: true, message: 'Landmark discovery throttled.' };
  }
  overpassNextAt = Date.now() + 4000;

  const box = `${cs},${cw},${cn},${ce}`;
  const query = `[out:json][timeout:8];(
    node["amenity"~"^(hospital|clinic|pharmacy|restaurant|cafe|bank|atm|fuel|school|college|police|townhall|place_of_worship|bus_station)$"]["name"](${box});
    node["shop"~"^(supermarket|convenience|mall|bakery|general)$"]["name"](${box});
    node["tourism"~"^(hotel|guest_house|hostel)$"]["name"](${box});
    node["railway"~"^(station|halt)$"]["name"](${box});
    node["highway"="bus_stop"]["name"](${box});
    way["leisure"="park"]["name"](${box});
  );out center 60;`;

  const endpoint = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'User-Agent': NOMINATIM_UA },
    body: 'data=' + encodeURIComponent(query),
    signal: AbortSignal.timeout(9000),
  }).catch(() => null);

  if (!response?.ok) {
    return { pois: [], cached: false, degraded: true, message: 'Nearby landmarks temporarily unavailable.' };
  }
  const data = await response.json().catch(() => null);
  const seen = new Set();
  const pois = [];
  for (const el of data?.elements || []) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const name = el.tags?.name;
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const id = `${el.type}:${el.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    pois.push({
      id,
      name,
      category: classifyPoi(el.tags),
      lat,
      lng,
    });
  }
  setCached(poiCache, gridKey, pois, 120);
  return { pois, cached: false, degraded: false };
}

async function recoverAddress(info, lookup = search) {
  const address = info?.address || '';
  const pin = info?.postalCode || address.match(/\b\d{6}\b/)?.[0];
  const city = info?.city;
  const house = info?.houseNumber || address.replace(pin || '', '').match(/\b\d+[a-zA-Z]?(?:[-/]\d+)?\b/)?.[0];
  if (!city || !pin || !house || address.length < 10) return null;
  const matches = (await lookup({ q: [address, city, pin].join(', ') })).filter(p =>
    normalize(city) === normalize(p.city) && String(p.postalCode) === String(pin) &&
    normalize(house) === normalize(p.houseNumber) && normalize(p.street).length > 3 &&
    normalize(address).includes(normalize(p.street)));
  return matches.length === 1 ? { ...matches[0], formattedAddress: address, source: 'address-match' } : null;
}

module.exports = { search, recoverAddress, fetchNearbyPois, isWithinTamilNadu, isTamilNaduAdmin, TAMIL_NADU_BOUNDS };
