const express = require('express');
const { hashPassword } = require('../services/crypto');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const Partner = require('../models/DeliveryPartner');
const Order = require('../models/Order');
const User = require('../models/User');
const Verification = require('../models/OTPVerification');
const { requireAuth, requireRole, sendSession } = require('../middleware/auth');
const { validateObjectId, authLimiter } = require('../middleware/security');
const { point, latLng, distance, destinationPoint } = require('../models/GeoPoint');
const { Offer, settings } = require('../models/Dispatch');
const { nearbyOrders, stats, assign, release, fresh } = require('../services/dispatch');
const { handler, check, safeOrder, active, liveStages, issueOtp, stamp, codeFor } = require('../services/delivery');
const { changed } = require('../services/realtime');
const { unchangedDestination } = require('../services/delivery');
const router = express.Router();

const clean = input => typeof input === 'string' ? input.trim() : '';
const photoValid = value => typeof value === 'string' && value.length < 360000 &&
  /^data:image\/(jpeg|png|webp);base64,(\/9j\/|iVBORw0KGgo|UklGR)[a-zA-Z0-9+/=]+$/.test(value);
router.post('/register', authLimiter, handler(async (req, res) => {
  const { name, phone, vehicleNumber, vehicleType, drivingLicence, profileImage, password, verificationId } = req.body;
  const email = clean(req.body.email).toLowerCase();
  check(clean(name).length >= 2 && /^\+?[0-9 -]{8,18}$/.test(clean(phone)) && /^\S+@\S+\.\S+$/.test(email), 'Enter your name, mobile and email.');
  check(['Bike','Scooter','Cycle','EV'].includes(vehicleType) && clean(vehicleNumber).length >= 4 &&
    clean(drivingLicence).length >= 5 && clean(drivingLicence).length <= 40, 'Check vehicle and licence details.');
  check(photoValid(profileImage), 'Upload a JPG, PNG or WebP profile photo under 250 KB.');
  check(typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72, 'Password must be 8 to 72 bytes.');
  check(!await User.exists({ email }), 'Email already registered.', 409);
  const verification = await Verification.findOneAndUpdate({ _id: verificationId, email, role: 'delivery', verified: true,
    expiresAt: { $gt: new Date() } }, { expiresAt: new Date() });
  check(verification, 'Verify your email before registering.', 403);
  const riderGeo = req.body.location ? point(req.body.location) : null;
  const partner = new Partner({ name, phone, vehicleNumber, vehicleType, drivingLicence, profileImage,
    ...(riderGeo ? { geo: riderGeo, location: latLng(riderGeo) } : {}),
    zone: clean(req.body.zone), status: 'Offline' });
  const user = new User({ name, phone, email, role: 'delivery', passwordHash: await hashPassword(password),
    deliveryPartnerId: partner._id, partnerApproved: false });
  partner.user = user._id;
  await partner.validate();
  await user.save();
  await partner.save();
  changed();
  res.status(201).json({ pendingApproval: true, user: user.toSafeJSON(), message: 'Registration submitted for admin approval.' });
}));

router.post('/login', authLimiter, handler(async (req, res) => {
  const user = await User.findOne({ email: clean(req.body.email).toLowerCase(), role: 'delivery' }).select('+passwordHash');
  check(user && await user.comparePassword(cleanPassword(req.body.password)), 'Invalid email or password.', 401);
  check(user.isActive && user.partnerApproved && user.deliveryPartnerId, 'Rider approval is required. Contact support if rejected.', 403);
  return sendSession(req, res, user);
}));
function cleanPassword(value) { return typeof value === 'string' ? value : ''; }

router.use(requireAuth, requireRole('delivery'), handler(async (req, res, next) => {
  check(req.user.deliveryPartnerId, 'Registration incomplete.', 403);
  req.rider = await Partner.findOne({ _id: req.user.deliveryPartnerId, user: req.user._id });
  check(req.rider, 'Rider profile unavailable.', 403);
  next();
}));
const own = req => ({ 'deliveryPartner.partnerId': req.rider._id });
const assigned = req => ({ ...own(req), _id: req.params.id, status: active });

router.get(['/me/dashboard', '/me/nearby', '/me/active', '/me/history', '/me/earnings'], handler(async (req, res) => {
  const partner = req.rider;
  const [config, orders] = await Promise.all([settings(), Order.find(own(req))
    .populate('restaurant', 'name phone address city pickupLocation geo').sort({ createdAt: -1 })]);
  const current = orders.find(o => active.$in.includes(o.status));
  const availableOrders = current || !req.path.match(/dashboard|nearby/) ? [] : await nearbyOrders(partner, config);
  const summary = await stats(partner, orders);
  const safe = orders.map(o => {
    const result = safeOrder(o);
    if (!active.$in.includes(o.status)) {
      result.customerInfo = { name: result.customerInfo.name, city: result.customerInfo.city };
      for (const field of ['deliveryLocation', 'customerLocation', 'riderLocation']) delete result[field];
    }
    return result;
  });
  if (req.path.endsWith('/nearby')) return res.json({ availableOrders });
  if (req.path.endsWith('/active')) return res.json({ order: current ? safeOrder(current) : null });
  if (req.path.endsWith('/history')) return res.json({ orders: safe.filter(o => o.status === 'Delivered') });
  if (req.path.endsWith('/earnings')) return res.json({ stats: summary });
  res.json({ partner, orders: safe, availableOrders, stats: summary, config, serverTime: Date.now(), eligible: Boolean(fresh(partner)) });
}));

router.get('/me/profile', (req, res) => res.json({ partner: req.rider }));
router.put('/me/profile', handler(async (req, res) => {
  const update = {};
  for (const key of ['name', 'zone', 'phone', 'bankDetails', 'profileImage']) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }
  if (update.phone) check(/^\+?[0-9 -]{8,18}$/.test(clean(update.phone)), 'Invalid phone.');
  if (update.profileImage && update.profileImage !== req.rider.profileImage) check(photoValid(update.profileImage), 'Invalid photo.');
  const partner = await Partner.findByIdAndUpdate(req.rider._id, { $set: update }, { returnDocument: 'after', runValidators: true });
  await User.updateOne({ _id: req.user._id }, { name: partner.name, phone: partner.phone });
  res.json({ partner });
}));

function validFix(input, rider) {
  const previous = rider.locationSource !== 'manual' && rider.lastFix && rider.geo ?
    { ...latLng(rider.geo), timestamp: +rider.lastFix, heading: rider.heading } : null;
  const geo = point(input);
  check(geo, 'Invalid GPS location.');
  const location = latLng(geo);
  const { heading, speedKmh, timestamp } = require('../services/telemetry').validateFix({ ...input, ...location }, previous);
  return { geo, location, lastFix: new Date(timestamp), heading, speedKmh, locationSource: 'gps' };
}
// A pin is an explicit routing origin. It is never a GPS sample, a breadcrumb,
// an arrival event or evidence of distance travelled.
function manualPosition({ lat, lng }) {
  const geo = point({ lat, lng });
  check(geo, 'Pin your current location on the map.');
  return { geo, location: latLng(geo), locationSource: 'manual', lastFix: new Date(), heading: null, speedKmh: null };
}
router.patch('/me/status', handler(async (req, res) => {
  const { online } = req.body;
  check(typeof online === 'boolean', 'Select online or offline.');
  const busy = await Order.exists({ ...own(req), status: active });
  check(!busy || online, 'Complete or release your delivery before going offline.', 409);
  const manual = online && req.body.source === 'manual';
  const update = online ? { status: busy ? 'On Delivery' : 'Available',
    ...(manual ? manualPosition(req.body) : validFix(req.body, req.rider)) } :
    { $set: { status: 'Offline' }, $unset: { geo: 1, location: 1, locationSource: 1, lastFix: 1, heading: 1, speedKmh: 1 } };
  const partner = await Partner.findOneAndUpdate({ _id: req.rider._id,
    ...(online ? { lastFix: req.rider.lastFix ?? null } : {}) }, update, { returnDocument: 'after', runValidators: true });
  check(partner, 'Location changed. Retry.', 409);
  const cleared = manual && busy ? await Order.findOneAndUpdate({
    ...own(req), status: active, 'riderLocation.updatedAt': { $lte: partner.lastFix },
  }, { $unset: { riderLocation: 1 } }) : null;
  changed(cleared, 'gps');
  res.json({ partner });
}));

router.patch(['/me/location', '/me/orders/:id/location'], handler(async (req, res) => {
  check(req.rider.status !== 'Offline', 'Go online to share GPS.', 409);
  check(req.body.source !== 'manual', 'Use the manual pin action to change your starting point.');
  check(req.rider.locationSource !== 'manual' || req.body.timestamp > +req.rider.lastFix,
    'Waiting for a new GPS reading.', 409);
  const fix = validFix(req.body, req.rider);
  const filter = { ...own(req), status: active };
  if (req.params.id) filter._id = req.params.id;
  const order = await Order.findOne(filter);
  if (req.params.id) check(order, 'No active assignment.', 404);
  const previous = await Partner.findOneAndUpdate({ _id: req.rider._id, status: { $ne: 'Offline' },
    lastFix: req.rider.lastFix ?? null }, { $set: fix });
  check(previous, 'Outdated GPS fix. Retry.', 409);
  let event;
  const pickup = ['Order Accepted', 'Going to Restaurant', 'Reached Restaurant'].includes(order?.deliveryStatus);
  const delivery = liveStages.includes(order?.deliveryStatus);
  if (order && (pickup || delivery)) {
    const dt = (fix.lastFix - previous.lastFix) / 1000;
    const diff = previous.geo ? distance(previous.geo, fix.geo) : 0;
    const moved = previous.locationSource !== 'manual' && dt > 0 && dt < 120 && diff >= Math.max(5, fix.geo.accuracy / 2);
    const sample = { ...fix.location, heading: fix.heading, speedKmh: fix.speedKmh, accuracy: fix.geo.accuracy };
    const update = { $inc: { travelledMeters: moved ? diff : 0 },
      $set: { riderLocation: { ...sample, updatedAt: fix.lastFix } } };
    const guard = { ...filter, _id: order._id, deliveryStatus: order.deliveryStatus,
      $or: [{ 'riderLocation.updatedAt': null }, { 'riderLocation.updatedAt': { $lt: fix.lastFix } }] };
    const target = pickup ? point(order.pickupLocation) : destinationPoint(order);
    const meters = target ? distance(target, fix.geo) : Infinity;
    if (order.deliveryStatus === 'Going to Restaurant' && meters <= 95) {
      update.$set.deliveryStatus = 'Reached Restaurant';
      event = 'ARRIVED_AT_RESTAURANT';
    } else if (order.deliveryStatus === 'On the Way' && meters <= 180 && !order.timeline.some(e => e.stage === 'ARRIVING')) {
      event = 'ARRIVING';
      guard['timeline.stage'] = { $ne: event };
    }
    if (event) update.$push = { timeline: stamp(event) };
    const saved = await Order.updateOne(guard, update);
    if (saved.matchedCount) {
      await require('../models/Breadcrumb').create({ order: order._id, rider: req.rider._id,
        at: fix.lastFix, phase: pickup ? 'pickup' : 'delivery', ...sample });
      changed(order, event ? 'order' : 'gps');
    }
  } else changed(null, 'gps');
  res.json({ updatedAt: fix.lastFix });
}));

router.post('/me/orders/:id/accept', validateObjectId, handler(async (req, res) => {
  const order = await assign(req.params.id, req.rider._id);
  changed(order);
  await order.populate('restaurant', 'name phone address city pickupLocation geo');
  res.json({ order: safeOrder(order) });
}));
router.post('/me/orders/:id/decline', validateObjectId, handler(async (req, res) => {
  const result = await Offer.updateOne({ rider: req.rider._id, order: req.params.id, state: 'sent', expiresAt: { $gt: new Date() } }, { state: 'declined' });
  check(result.modifiedCount, 'Offer expired.', 409);
  res.json({ released: true });
}));
router.post('/me/orders/:id/reject', validateObjectId, handler(async (req, res) => {
  check(clean(req.body.reason), 'Add a reason.');
  const order = await release(req.params.id, req.rider._id);
  changed(order, 'order', req.rider._id);
  res.json({ released: true });
}));
router.post('/me/orders/:id/request-destination', validateObjectId, handler(async (req, res) => {
  const original = await Order.findOne(assigned(req));
  check(original, 'Active delivery not found.', 404);
  check(['Order Picked Up', ...liveStages].includes(original.deliveryStatus), 'Finish pickup before starting delivery.', 409);
  const known = destinationPoint(original);
  if (known || original.locationRequestedAt > new Date(Date.now() - 60000)) {
    return res.json({ order: safeOrder(original) });
  }
  const update = { $set: { locationRequestedAt: new Date() } };
  const saved = await Order.findOneAndUpdate({
    ...unchangedDestination(original), ...own(req), locationRequestedAt: original.locationRequestedAt ?? null,
  }, update, { returnDocument: 'after', runValidators: true });
  if (saved) changed(saved, 'pin-request');
  const order = saved || await Order.findOne(assigned(req));
  check(order, 'This delivery is no longer active.', 409);
  res.json({ order: safeOrder(order) });
}));

router.post('/me/orders/:id/issues', validateObjectId, handler(async (req, res) => {
  const reason = clean(req.body.reason);
  check(reason && reason.length <= 500, 'Enter an issue under 500 characters.');
  const order = await Order.findOneAndUpdate(assigned(req), { $push: { issues: { reason, at: new Date() } } }, { returnDocument: 'after' });
  check(order, 'Active delivery not found.', 404);
  changed(order);
  res.json({ order: safeOrder(order) });
}));

const stages = {
  'Pending Assignment': ['Going to Restaurant', 'RIDER_GOING_TO_RESTAURANT'],
  'Order Accepted': ['Going to Restaurant', 'RIDER_GOING_TO_RESTAURANT'],
  'Going to Restaurant': ['Reached Restaurant', 'ARRIVED_AT_RESTAURANT'],
  'Reached Restaurant': ['Order Picked Up', 'PICKED_UP'],
  'Order Picked Up': ['On the Way', 'OUT_FOR_DELIVERY'],
  'On the Way': ['Arrived at Customer', 'ARRIVED_AT_CUSTOMER'],
  'Arrived at Customer': ['OTP Verified', 'OTP_VERIFIED'],
  'OTP Verified': ['Delivered', 'DELIVERED'],
};
const otpLimit = rateLimit({ windowMs: 60000, max: 12, keyGenerator: req => req.user.id,
  skip: req => !['OTP Verified', 'Order Picked Up'].includes(req.body.deliveryStatus),
  message: { message: 'Too many OTP attempts. Please wait one minute.' } });

router.patch('/me/orders/:id', validateObjectId, otpLimit, handler(async (req, res) => {
  const next = req.body.deliveryStatus;
  const filter = assigned(req);
  const current = await Order.findOne(filter).select('+otpNonce');
  check(current, 'Active assignment not found.', 404);
  const stage = stages[current.deliveryStatus];
  check(stage && next === stage[0], 'Refresh your order and complete the current step.', 409);
  filter.deliveryStatus = current.deliveryStatus;
  const patch = { deliveryStatus: next };
  if (liveStages.includes(next) && !point(current.riderLocation) && point(req.rider?.geo)) {
    const riderPt = latLng(req.rider.geo);
    patch.riderLocation = {
      ...riderPt,
      heading: req.rider.heading,
      speedKmh: req.rider.speedKmh,
      accuracy: req.rider.geo.accuracy || 50,
      updatedAt: req.rider.lastFix || new Date(),
    };
  }
  const update = { $set: patch, $push: { timeline: stamp(stage[1]) } };
  if (['On the Way', 'Arrived at Customer', 'OTP Verified', 'Delivered'].includes(next)) {
    check(destinationPoint(current), 'Waiting for customer location confirmation.', 409);
  }
  if (next === 'Arrived at Customer') {
    await current.populate('user', 'email name');
    const customerEmail = current.user?.email;
    const otp = codeFor(current, 'delivery');
    if (customerEmail && otp && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
        await transporter.sendMail({
          from: `"CHEFNAVI Delivery" <${process.env.SMTP_USER}>`,
          to: customerEmail,
          subject: `CHEFNAVI Delivery OTP for Order #${current.orderNumber}`,
          html: `<div style="font-family:sans-serif;padding:20px;"><h2>Your Delivery Partner has arrived!</h2><p>Share this 4-digit Delivery OTP with your rider to complete order <strong>#${current.orderNumber}</strong>:</p><div style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:16px 0;color:#d97706;">${otp}</div><p>Thank you for ordering with CHEFNAVI!</p></div>`,
        });
      } catch (mailErr) {
        console.warn('[Delivery OTP Email] Failed:', mailErr.message);
      }
    }
  }
  if (next === 'Order Picked Up' || next === 'OTP Verified') {
    const pickup = next === 'Order Picked Up';
    const field = pickup ? 'pickupAttempts' : 'otpAttempts';
    const key = pickup ? 'pickupOtp' : 'otpNonce';
    const submitted = clean(req.body[pickup ? 'pickupOtp' : 'deliveryOtp']);
    const expected = pickup ? current.pickupOtp : codeFor(current);
    const who = pickup ? 'restaurant' : 'customer';
    if (!pickup) {
      check(current.otpExpiresAt > new Date(), 'Ask the customer to refresh the expired OTP.', 410);
      filter.otpExpiresAt = { $gt: new Date() };
    }
    check(expected && current[field] < 5, 'Ask the ' + who + ' to refresh the OTP.', 429);
    filter[key] = current[key];
    filter.$or = [{ [field]: { $lt: 5 } }, { [field]: null }];
    if (!/^\d{4}$/.test(submitted) || !/^\d{4}$/.test(expected) ||
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(submitted))) {
      await Order.updateOne(filter, { $inc: { [field]: 1 } });
      check(false, 'Incorrect OTP for #' + current.orderNumber + '. Confirm with the ' + who + '.');
    }
    update.$unset = { [key]: 1 };
    if (pickup) update.$unset.riderLocation = 1;
    if (!pickup) patch.otpVerifiedAt = new Date();
  }
  if (next === 'On the Way') {
    Object.assign(patch, issueOtp(), { status: 'Out for Delivery' });
    update.$unset = { deliveryOtp: 1 };
  }
  if (next === 'Delivered') {
    check(current.otpVerifiedAt, 'Verify the delivery OTP first.', 409);
    const paid = current.paymentStatus === 'Paid' || (current.paymentMethod === 'COD' &&
      current.paymentStatus === 'Pending' && req.body.cashCollected === true);
    check(paid, 'Confirm payment before completing this delivery.', 409);
    filter.paymentStatus = current.paymentStatus;
    Object.assign(patch, { status: 'Delivered', completedAt: new Date(), paymentStatus: 'Paid',
      payout: current.payout ?? (await settings()).payout });
    update.$unset = { activeRider: 1, riderLocation: 1, otpNonce: 1, deliveryOtp: 1 };
  }
  const order = await Order.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true });
  check(order, 'The order or OTP has changed. Refresh and retry.', 409);
  if (next === 'Delivered') {
    await Partner.updateOne({ _id: req.rider._id }, { $inc: { completedDeliveries: 1, earnings: order.payout }, $set: { status: 'Available' } });
  }
  changed(order);
  res.json({ order: safeOrder(order) });
}));

module.exports = router;
