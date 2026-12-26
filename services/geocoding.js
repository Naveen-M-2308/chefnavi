const { point } = require('../models/GeoPoint');
const { check } = require('./delivery');

const TAMIL_NADU_BOUNDS = { minLat: 8.0, maxLat: 13.65, minLng: 76.2, maxLng: 80.4 };
const NOMINATIM_UA = 'ChefNavi/1.0 (https://chefnavi.vercel.app; contact@chefnavi.vercel.app)';
const CACHE_TTL_MS = 15 * 60 * 1000;
const POI_CACHE_TTL_MS = 5 * 60 * 1000;

const geocodeCache = new Map();
const poiCache = new Map();
let nominatimNextAt = 0;
let nominatimQueue = Promise.resolve();
let overpassNextAt = 0;

const normalize = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function isWithinTamilNadu(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= TAMIL_NADU_BOUNDS.minLat && lat <= TAMIL_NADU_BOUNDS.maxLat &&
    lng >= TAMIL_NADU_BOUNDS.minLng && lng <= TAMIL_NADU_BOUNDS.maxLng;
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

function scheduleNominatim(task) {
  const run = nominatimQueue.then(async () => {
    const wait = Math.max(0, nominatimNextAt - Date.now());
    if (wait > 0) await new Promise(r => setTimeout(r, wait));
    nominatimNextAt = Date.now() + 1100;
    return task();
  });
  nominatimQueue = run.catch(() => {});
  return run;
}

function mapNominatimItem(item, isQuery) {
  const lat = Number(item?.lat);
  const lng = Number(item?.lon);
  const geo = point({ lat, lng });
  if (!geo || !isWithinTamilNadu(lat, lng)) return null;
  const a = item.address || {};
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

async function searchNominatim(params) {
  const base = (process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/$/, '');
  const cacheKey = params.q
    ? `q:${String(params.q).trim().toLowerCase()}`
    : `r:${Number(params.lat).toFixed(5)},${Number(params.lon).toFixed(5)}`;
  const cached = getCached(geocodeCache, cacheKey, CACHE_TTL_MS);
  if (cached) return cached;

  const isPublic = base.includes('nominatim.openstreetmap.org');
  const exec = async () => {
    const url = new URL(base + (params.q ? '/search' : '/reverse'));
    const qs = {
      format: 'jsonv2',
      addressdetails: '1',
      'accept-language': 'en',
      ...(params.q ? {
        q: params.q,
        countrycodes: 'in',
        viewbox: `${TAMIL_NADU_BOUNDS.minLng},${TAMIL_NADU_BOUNDS.maxLat},${TAMIL_NADU_BOUNDS.maxLng},${TAMIL_NADU_BOUNDS.minLat}`,
        bounded: '1',
        limit: '5',
      } : {
        lat: String(params.lat),
        lon: String(params.lon),
        zoom: '18',
      }),
    };
    url.search = new URLSearchParams(qs);
    const response = await fetch(url, {
      headers: { 'User-Agent': NOMINATIM_UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (response?.status === 429) {
      check(false, 'Address lookup is temporarily busy. Please wait a moment and try again.', 429);
    }
    check(response?.ok, 'Address lookup unavailable. Confirm the pin and enter your address.', 503);
    const data = await response.json();
    const list = Array.isArray(data) ? data : [data];
    const places = list.map(item => mapNominatimItem(item, Boolean(params.q))).filter(Boolean);
    if (places.length) setCached(geocodeCache, cacheKey, places);
    return places;
  };

  return isPublic ? scheduleNominatim(exec) : exec();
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

module.exports = { search, recoverAddress, fetchNearbyPois, isWithinTamilNadu, TAMIL_NADU_BOUNDS };
