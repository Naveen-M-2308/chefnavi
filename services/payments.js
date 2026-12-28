const crypto = require('crypto');
const Razorpay = require('razorpay');
const Attempt = require('../models/CheckoutAttempt');
const Order = require('../models/Order');
const checkout = require('./checkout');
const { check, hash, stamp } = require('./delivery');
const { JWT_SECRET } = require('../middleware/auth');
const { latLng } = require('../models/GeoPoint');
const { changed } = require('./realtime');

function gateway() {
  const { RAZORPAY_KEY_ID: key_id, RAZORPAY_KEY_SECRET: key_secret } = process.env;
  check(key_id && key_secret, 'Online payments are unavailable. Please use COD.', 503);
  return new Razorpay({ key_id, key_secret });
}

function checkSignature(data, signature, secret) {
  check(secret, 'Payment verification is not configured.', 503);
  const expected = crypto.createHmac('sha256', secret).update(data).digest();
  check(typeof signature === 'string' && /^[a-f0-9]{64}$/i.test(signature) &&
    crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex')), 'Payment signature invalid.', 402);
}

// Normalize the ordering of keys so retries from an equivalent JSON client match.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  return value;
}
function identify(req) {
  const { clientOrderId, items, expectedTotal, customerInfo, deliveryLocation, paymentMethod, promoCode } = req.body;
  const validId = typeof clientOrderId === 'string' && /^[A-Za-z0-9_-]{20,100}$/.test(clientOrderId);
  // An old local API client may still create a one-off COD order.
  const legacy = process.env.NODE_ENV !== 'production' && !req.get('Origin') && !req.get('X-ChefNavi') &&
    paymentMethod === 'COD' && clientOrderId == null;
  check(validId || legacy, 'Refresh checkout to get a request ID.');
  const key = hash((req.user?.id || 'guest') + '/' + (validId ? clientOrderId : (req.legacyId ||= crypto.randomUUID())));
  const digest = hash(JSON.stringify(canonical({ items, expectedTotal, customerInfo, deliveryLocation, paymentMethod, promoCode })));
  return { key, digest };
}

function guestProof(key) {
  return crypto.createHmac('sha256', JWT_SECRET).update('guest/' + key).digest('hex');
}

async function snapshot(req, { key, digest }) {
  const { deliveryLocation, customerInfo, orderItems, subtotal, normalizedPromo, discount,
    deliveryFee, tax, total, resolvedMethod, pickupLocation, restaurantId } = await checkout(req.body);
  check(req.body.expectedTotal === total || (resolvedMethod === 'COD' && req.body.expectedTotal == null),
    'Cart prices changed. Review the total before ordering.', 409);
  check(Number.isSafeInteger(Math.round(total * 100)) && total >= 1, 'Check the order total.');
  return {
    checkoutKey: key, checkoutDigest: digest, user: req.user?._id || null,
    guestHash: req.user ? undefined : hash(guestProof(key)),
    customerInfo: { name: customerInfo.name.trim(), phone: customerInfo.phone.trim(), address: deliveryLocation.formattedAddress,
      city: deliveryLocation.city, notes: String(customerInfo.notes || '').trim() },
    items: orderItems, restaurant: restaurantId, customerLocation: latLng(deliveryLocation), deliveryLocation,
    pickupLocation,
    promoCode: normalizedPromo, discount, subtotal, deliveryFee, tax, total, paymentMethod: resolvedMethod,
  };
}
function matching(ok) {
  check(ok, 'Checkout details changed. Review your order before trying again.', 409);
}
async function existing({ key, digest }, paymentId) {
  const order = await Order.findOne({ checkoutKey: key }).select('+checkoutDigest +paymentId');
  if (order) matching(order.checkoutDigest === digest && order.paymentId === paymentId);
  return order;
}
async function commit(draft, payment) {
  let order;
  try {
    order = await Order.create({ ...draft, orderNumber: 'CN-' + crypto.randomBytes(4).toString('hex').toUpperCase(),
      paymentStatus: payment ? 'Paid' : 'Pending', paymentId: payment?.id, gatewayOrder: payment?.order_id,
      status: 'Placed', timeline: [stamp('ORDER_PLACED')] });
    changed(order);
  } catch (err) {
    if (err.code !== 11000) throw err;
    order = await existing({ key: draft.checkoutKey, digest: draft.checkoutDigest }, payment?.id);
    matching(order);
  }
  if (payment) await Attempt.updateOne({ _id: draft.checkoutKey }, { $unset: { draft: 1 } });
  return order;
}

async function start(req) {
  check(['Card', 'UPI'].includes(req.body.paymentMethod), 'Choose an online payment method.');
  const id = identify(req);
  const options = { key_id: process.env.RAZORPAY_KEY_ID, currency: 'INR' };
  const complete = await Order.findOne({ checkoutKey: id.key }).select('+checkoutDigest');
  if (complete) {
    matching(complete.checkoutDigest === id.digest);
    return { complete };
  }
  const client = gateway();
  check(process.env.NODE_ENV !== 'production' || process.env.RAZORPAY_WEBHOOK_SECRET,
    'Online payments need a configured webhook. Please use COD.', 503);
  let attempt = await Attempt.findById(id.key);
  if (attempt?.draft) {
    // A payment dialog may be reopened after a menu or pickup change.
    // Revalidate before offering payment, without rewriting a bound draft.
    matching(attempt.digest === id.digest);
    const current = await snapshot(req, id);
    matching(String(attempt.draft.restaurant) === current.restaurant);
  }
  if (!attempt) {
    const draft = await snapshot(req, id);
    try {
      attempt = await Attempt.create({ _id: id.key, digest: id.digest, draft, amount: Math.round(draft.total * 100),
        expiresAt: new Date(Date.now() + 7 * 86400000) });
    } catch (err) {
      if (err.code !== 11000) throw err;
      attempt = await Attempt.findById(id.key);
    }
  }
  matching(attempt?.digest === id.digest);
  if (attempt.gatewayOrder) return { ...options, order_id: attempt.gatewayOrder, amount: attempt.amount };
  // A gateway order is only returned after its id is durably bound to this checkout.
  const leaseUntil = new Date(Date.now() + 45000);
  const claimed = await Attempt.updateOne({ _id: id.key, gatewayOrder: null,
    $or: [{ leaseUntil: null }, { leaseUntil: { $lt: new Date() } }] }, { $set: { leaseUntil } });
  check(claimed.modifiedCount, 'Payment setup is in progress. Retry shortly.', 409);
  const order = await client.orders.create({ receipt: 'cn_' + id.key.slice(0, 32), currency: 'INR', amount: attempt.amount });
  check(/^order_[A-Za-z0-9]+$/.test(order.id) && order.currency === 'INR' && Number(order.amount) === attempt.amount,
    'Gateway order could not be confirmed.', 502);
  const saved = await Attempt.updateOne({ _id: id.key, leaseUntil, gatewayOrder: null }, { $set: { gatewayOrder: order.id } });
  matching(saved.modifiedCount);
  return { ...options, order_id: order.id, amount: attempt.amount };
}

async function capture(paymentId, gatewayOrder, id) {
  check(typeof paymentId === 'string' && /^pay_[A-Za-z0-9]+$/.test(paymentId) &&
    typeof gatewayOrder === 'string' && /^order_[A-Za-z0-9]+$/.test(gatewayOrder), 'Verified payment required.', 402);
  const done = await Order.findOne({ gatewayOrder }).select('+checkoutKey +paymentId +checkoutDigest');
  if (done) {
    matching(done.paymentId === paymentId && (!id || (id.key === done.checkoutKey && (!id.digest || id.digest === done.checkoutDigest))));
    return done;
  }
  const attempt = await Attempt.findOne({ gatewayOrder });
  check(attempt && (!id || (id.key === attempt.id && (!id.digest || id.digest === attempt.digest))),
    'Payment does not belong to this checkout.', 402);
  if (!attempt.draft) {
    const committed = await existing({ key: attempt.id, digest: attempt.digest }, paymentId);
    matching(committed);
    return committed;
  }
  const proof = await gateway().payments.fetch(paymentId);
  check(proof.id === paymentId && proof.order_id === gatewayOrder && proof.status === 'captured' &&
    proof.currency === 'INR' && Number(proof.amount) === attempt.amount && !Number(proof.amount_refunded),
    'Payment is not confirmed for this total. Check your orders before retrying.', 402);
  return commit(attempt.draft, proof);
}

async function place(req) {
  const id = identify(req);
  const { paymentMethod, paymentId, razorpayOrder, signature } = req.body;
  if (paymentMethod === 'COD') {
    const previous = await existing(id);
    if (previous) return previous;
    matching(!await Attempt.exists({ _id: id.key }));
    return commit(await snapshot(req, id));
  }
  check(paymentId && razorpayOrder, 'Verified payment required.', 402);
  checkSignature(razorpayOrder + '|' + paymentId, signature, process.env.RAZORPAY_KEY_SECRET);
  return capture(paymentId, razorpayOrder, id);
}

module.exports = { place, start, capture, identify, checkSignature, guestProof };
