const { point } = require('../models/GeoPoint');
const { check } = require('./delivery');

const normalize = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
async function search(params, allowDemo = false) {
  const base = process.env.PHOTON_URL || (allowDemo && process.env.NODE_ENV !== 'production' ? 'https://photon.komoot.io' : '');
  check(base, 'Address search unavailable. Use GPS, adjust the pin and enter the address.', 503);
  const url = new URL(base.replace(/\/$/, '') + (params.q ? '/api/' : '/reverse/'));
  url.search = new URLSearchParams({ ...params, limit: 5, lang: 'en' });
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  check(response?.ok, 'Address lookup unavailable. Confirm the pin and enter your address.', 503);
  const data = await response.json();
  return (data.features || []).flatMap(feature => {
    const p = feature.properties;
    const geo = point({ coordinates: feature.geometry?.coordinates });
    if (!geo || !p) return [];
    const village = p.village || p.locality || p.suburb || p.district || '';
    const city = p.city || p.town || p.village || p.county || '';
    const street = p.street || (p.osm_key === 'highway' ? p.name : '') || village;
    return [{ ...geo, houseNumber: p.housenumber || '', street, village, area: village, city,
      taluk: p.county || '', district: p.state_district || '', state: p.state || '', postalCode: p.postcode || '',
      formattedAddress: [...new Set([p.housenumber, params.q ? p.name : '', street, village, city, p.county, p.state, p.postcode].filter(Boolean))].join(', ') }];
  });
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
module.exports = { search, recoverAddress };
