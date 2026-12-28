const crypto = require('crypto');
const Order = require('../models/Order');
const { point, latLng, destinationPoint, distance } = require('../models/GeoPoint');
const { pickupFor, pickupPoint } = require('./restaurantPickup');
const { JWT_SECRET } = require('../middleware/auth');

const active = { $in: ['Placed', 'Preparing', 'Out for Delivery'] };
const liveStages = ['On the Way', 'Arrived at Customer', 'OTP Verified'];
const stamp = stage => ({ stage, at: new Date() });
const secret = process.env.DELIVERY_OTP_SECRET || JWT_SECRET;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function handler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(err => {
    if (err.code === 11000) return res.status(409).json({ message: 'This record has already been claimed.' });
    if (err.status) return res.status(err.status).json({ message: err.message,
      code: err.code === 'PICKUP_UNAVAILABLE' ? err.code : undefined });
    if (['ValidationError', 'CastError'].includes(err.name)) return res.status(400).json({ message: 'Invalid request fields.' });
    next(err);
  });
}

function issueOtp() {
  return { otpNonce: crypto.randomBytes(32).toString('hex'), otpExpiresAt: new Date(Date.now() + 30 * 60000), otpAttempts: 0 };
}
function codeFor(order) {
  if (!order.otpNonce) return '';
  const key = crypto.createHmac('sha256', secret).update(order._id + ':' + order.otpNonce).digest();
  return String(1000 + key.readUInt32BE(0) % 9000);
}
function safeOrder(order, customer = false) {
  const result = order.toObject();
  for (const field of ['deliveryOtp', 'otpNonce', 'pickupOtp', 'guestHash', 'paymentId', 'checkoutKey', 'checkoutDigest', 'gatewayOrder', 'refundId', 'pickupAttempts', 'otpAttempts', 'activeRider']) delete result[field];
  const destination = destinationPoint(order);
  const saved = latLng(destination);
  const pickup = pickupPoint(order.pickupLocation);
  if (pickup && destination) result.deliveryMeters = Math.round(distance(pickup, destination));
  if (!saved) delete result.deliveryLocation;
  result.customerLocation = saved;
  result.needsConfirmation = !saved;
  if (customer) {
    delete result.issues;
    if (result.deliveryPartner && !active.$in.includes(order.status)) delete result.deliveryPartner.phone;
    if (!liveStages.includes(order.deliveryStatus) || !active.$in.includes(order.status) ||
        !order.riderLocation?.updatedAt || Date.now() - order.riderLocation.updatedAt > 90000) delete result.riderLocation;
    if (saved && ['On the Way', 'Arrived at Customer'].includes(order.deliveryStatus) &&
        active.$in.includes(order.status) && order.otpExpiresAt > new Date() && order.otpAttempts < 5) {
      result.deliveryOtp = codeFor(order);
    }
  }
  return result;
}
function requireOwner(req, order) {
  check(order, 'Order not found.', 404);
  const token = require('../middleware/auth').readCookie(req.headers, 'cn_guest_' + order.orderNumber) || req.get('X-Order-Token');
  const isGuest = !order.user && token && order.guestHash && hash(token) === order.guestHash;
  const owner = req.user?.role === 'customer' && order.user && String(order.user) === String(req.user._id);
  check(owner || isGuest || req.user?.role === 'admin', 'Use the account or device that placed this order.', 403);
}

// A GPS heartbeat also changes updatedAt. Compare the destination fields themselves
// so a moving rider cannot invalidate a customer's pin submission.
function unchangedDestination(order) {
  return {
    _id: order._id, status: active,
    'deliveryLocation.coordinates': order.deliveryLocation?.coordinates ?? null,
    'customerLocation.lat': order.customerLocation?.lat ?? null,
    'customerLocation.lng': order.customerLocation?.lng ?? null,
    'customerInfo.address': order.customerInfo.address,
  };
}

function isInsideTamilNadu(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 8.0 && lat <= 13.6 && lng >= 76.1 && lng <= 80.4;
}

function addressSnapshot(input, source = 'confirmed') {
  const location = point(input);
  check(location && input.confirmed === true && input.selectionMethod !== 'manual',
    'Pin and confirm your delivery location on the map.');
  check(isInsideTamilNadu(location.coordinates[1], location.coordinates[0]),
    'Delivery is currently available only within Tamil Nadu.');
  const required = ['street', 'city', 'postalCode'];
  for (const key of [...required, 'houseNumber', 'floorNumber', 'buildingName', 'premise', 'subpremise', 'village', 'taluk', 'district', 'state', 'country', 'placeId', 'plusCode', 'area', 'districtState', 'landmark', 'deliveryInstructions']) {
    const value = input[key] ?? '';
    check(typeof value === 'string' && value.length <= 180 && (!required.includes(key) || value.trim()),
      'Please check ' + key + '.');
    location[key] = value.trim();
  }
  check(/^\d{6}$/.test(location.postalCode), 'Enter a valid six-digit postal code.');
  check(!location.state || /tamil\s*nadu|தமிழ்நாடு|^tn$/i.test(location.state),
    'Delivery is currently available only within Tamil Nadu.');
  location.source = source;
  location.selectionMethod = ['map_click', 'map_drag', 'gps', 'search', 'places_autocomplete', 'saved'].includes(input.selectionMethod)
    ? input.selectionMethod : 'map_pin';
  location.confirmedAt = new Date();
  [location.longitude, location.latitude] = location.coordinates;
  const lines = ['houseNumber', 'floorNumber', 'buildingName', 'street', 'village', 'taluk', 'district', 'area', 'landmark', 'city', 'state', 'districtState'];
  const seen = new Set();
  const parts = lines.flatMap(key => location[key].split(',')).map(p => p.replace(/\b\d{6}\b/g, code =>
    code === location.postalCode ? '' : code).replace(/[\s-]+$/, '').trim()).filter(part => {
    const key = part.replace(/^dist(?:rict)?\s*[:.-]\s*/i, '').toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  location.formattedAddress = parts.join(', ') + ' - ' + location.postalCode;
  return location;
}

async function changeKitchen(orderId, status, restaurant) {
  const previous = { Preparing: 'Placed', 'Out for Delivery': 'Preparing', Cancelled: 'Placed' }[status];
  check(previous, 'Invalid kitchen action.');
  const entries = status === 'Preparing' ? [stamp('RESTAURANT_ACCEPTED'), stamp('PREPARING')] :
    [stamp(status === 'Cancelled' ? 'CANCELLED' : 'READY_FOR_PICKUP')];
  const filter = { _id: orderId, status: previous, ...(restaurant && { restaurant }) };
  const existing = await Order.findOne(filter).populate('restaurant', 'pickupLocation geo address city');
  check(existing, 'The order has changed or is unavailable.', 409);
  const patch = { status };
  if (status === 'Out for Delivery') {
    const pickup = pickupFor(existing.restaurant);
    check(pickup, 'Set the restaurant pickup entrance in Restaurant Profile first.', 409);
    patch.pickupLocation = pickup;
    patch.pickupOtp = String(crypto.randomInt(1000, 10000));
    patch.pickupAttempts = 0;
  }
  if (status === 'Cancelled' && existing.paymentStatus === 'Paid' && existing.paymentMethod !== 'COD') {
    patch.paymentStatus = 'Refund Pending';
    patch.refundRequestedAt = new Date();
    entries.push(stamp('REFUND_REQUESTED'));
  }
  const order = await Order.findOneAndUpdate(filter, { $set: patch, $push: { timeline: { $each: entries } } }, { returnDocument: 'after' });
  check(order, 'Order already changed.', 409);
  if (patch.refundRequestedAt) {
    try { return await require('./refunds').syncRefund(order.id); }
    catch { console.warn('[payments] Refund needs review', order.id); }
  }
  return order;
}
module.exports = { handler, check, safeOrder, stamp, active, liveStages, issueOtp, codeFor, addressSnapshot, requireOwner, hash, changeKitchen, unchangedDestination };
