const express = require('express');
const { place } = require('../services/payments');
const orderResponse = require('../services/orderResponse');
const checkout = require('../services/checkout');
const Order = require('../models/Order');
const { optionalAuth, requireAuth, requireAdmin, requireRole } = require('../middleware/auth');

const router = express.Router();

const { handler, check, safeOrder, active, requireOwner, addressSnapshot, issueOtp, changeKitchen, unchangedDestination } = require('../services/delivery');
const { changed } = require('../services/realtime');
const { latLng, destinationPoint } = require('../models/GeoPoint');
const { authLimiter, validateObjectId } = require('../middleware/security');

router.post('/quote', optionalAuth, handler(async (req, res) => {
  check(!req.user || req.user.role === 'customer', 'Only customers can request a cart total.', 403);
  const { subtotal, discount, total, deliveryMeters } = await checkout(req.body, true);
  res.json({ subtotal, discount, total, deliveryMeters });
}));

router.post('/', optionalAuth, handler(async (req, res) => {
    check(!req.user || req.user.role === 'customer', 'Only customers can place orders.', 403);
    orderResponse(req, res, await place(req));
}));

router.get('/my', requireAuth, requireRole('customer'), handler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id, historyHidden: { $ne: true } })
    .select('+otpNonce').populate('restaurant', 'name address city phone').sort({ createdAt: -1 });
  res.json({ orders: orders.map(o => safeOrder(o, true)) });
}));

router.get('/location-requests', requireAuth, requireRole('customer'), handler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id, status: active })
    .sort({ locationRequestedAt: -1 }).select('orderNumber deliveryLocation customerLocation');
  const pending = orders.find(o => !destinationPoint(o));
  res.json({ orderNumber: pending?.orderNumber || null });
}));

router.get('/track/:orderNumber', optionalAuth, handler(async (req, res) => {
  const order = await Order.findOne({ orderNumber: req.params.orderNumber.trim().replace(/^#/, '').toUpperCase() })
    .select('+otpNonce +guestHash').populate('restaurant', 'name address city phone');
  requireOwner(req, order);
  const view = safeOrder(order, req.user?.role !== 'admin');
  if (order.deliveryPartner?.partnerId && (order.status === 'Delivered' || view.riderLocation && order.status === 'Out for Delivery')) {
    view.trail = (await require('../models/Breadcrumb').find({
      order: order._id, rider: order.deliveryPartner.partnerId, phase: 'delivery',
      at: { $gt: new Date(Date.now() - 86400000) },
    }).select('lat lng at speedKmh heading phase -_id').sort({ at: -1 }).limit(2000).lean()).reverse();
  }
  res.json({ order: view });
}));

router.patch('/:id/destination', optionalAuth, validateObjectId, handler(async (req, res) => {
  const order = await Order.findById(req.params.id).select('+guestHash');
  requireOwner(req, order);
  check(!destinationPoint(order), 'This order already has a confirmed location.', 409);
  const deliveryLocation = addressSnapshot(req.body.deliveryLocation, req.user?.role === 'admin' ? 'admin' : 'customer');
  const updated = await Order.findOneAndUpdate(unchangedDestination(order),
    { $set: { deliveryLocation, customerLocation: latLng(deliveryLocation),
      'customerInfo.address': deliveryLocation.formattedAddress, 'customerInfo.city': deliveryLocation.city },
      $unset: { locationRequestedAt: 1 } }, { returnDocument: 'after', runValidators: true }).select('+otpNonce');
  check(updated, 'Order updated. Reload before confirming the pin.', 409);
  changed(updated, 'destination');
  res.json({ order: safeOrder(updated, true) });
}));

router.post('/:id/otp', optionalAuth, validateObjectId, authLimiter, handler(async (req, res) => {
  const order = await Order.findById(req.params.id).select('+guestHash');
  requireOwner(req, order);
  check(req.user?.role !== 'admin', 'Only the customer can request an OTP.', 403);
  check(destinationPoint(order), 'Confirm your entrance first.', 409);
  const updated = await Order.findOneAndUpdate({ _id: order._id, status: active, deliveryStatus: { $in: ['On the Way','Arrived at Customer'] },
    $or: [{ otpExpiresAt: null }, { otpExpiresAt: { $lte: new Date(Date.now() + 29 * 60000) } }] },
    { $set: issueOtp(), $unset: { deliveryOtp: 1 } }, { returnDocument: 'after' }).select('+otpNonce');
  check(updated, 'Wait a minute between OTP requests during an active delivery.', 429);
  changed(updated);
  res.json({ order: safeOrder(updated, true) });
}));

router.patch('/:id/status', requireAuth, requireAdmin, validateObjectId, handler(async (req, res) => {
  const order = await changeKitchen(req.params.id, req.body.status);
  changed(order);
  res.json({ order: safeOrder(order) });
}));

module.exports = router;
