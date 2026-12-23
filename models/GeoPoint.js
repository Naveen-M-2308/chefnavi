const { Schema } = require('mongoose');

function validPair(pair) {
  return Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite) &&
    Math.abs(pair[0]) <= 180 && Math.abs(pair[1]) <= 90 && (pair[0] !== 0 || pair[1] !== 0);
}

function pointSchema(fields = {}) {
  return new Schema({
    type: { type: String, enum: ['Point'], default: 'Point', required: true },
    coordinates: { type: [Number], default: undefined, required: true, validate: validPair },
    accuracy: { type: Number, min: 0 },
    verifiedAt: { type: Date, default: Date.now },
    ...fields,
  }, { _id: false });
}

function point(input) {
  if (!input) return null;
  const coordinates = input.coordinates || [input.lng, input.lat];
  if (!validPair(coordinates) || (input.type && input.type !== 'Point')) return null;
  const accuracy = input.accuracy ?? undefined;
  if (accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0)) return null;
  return { type: 'Point', coordinates: [...coordinates], accuracy, verifiedAt: new Date() };
}

function latLng(input) {
  const value = point(input);
  return value && { lat: value.coordinates[1], lng: value.coordinates[0] };
}

// Older manual checkouts copied coarse geocodes into BOTH location fields.
// Never fall back to that duplicate if an untrusted snapshot exists.
function destinationPoint(order) {
  const pin = order.deliveryLocation;
  if (pin?.selectionMethod === 'manual' || pin?.source === 'address-match') return null;
  return pin?.coordinates ? point(pin) : point(order.customerLocation);
}

function distance(a, b) {
  const [x, y] = a.coordinates;
  const [u, v] = b.coordinates;
  const rad = Math.PI / 180;
  const h = Math.sin((y - v) * rad / 2) ** 2 +
    Math.cos(y * rad) * Math.cos(v * rad) * Math.sin((x - u) * rad / 2) ** 2;
  return 2 * 6378100 * Math.asin(Math.min(1, Math.sqrt(h)));
}

module.exports = { pointSchema, point, destinationPoint, latLng, validPair, distance };
