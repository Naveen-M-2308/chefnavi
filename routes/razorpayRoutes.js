const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const { handler, check } = require('../services/delivery');
const { start, identify, capture, checkSignature } = require('../services/payments');
const orderResponse = require('../services/orderResponse');
const router = express.Router();

router.use(optionalAuth, (req, res, next) => {
  if (req.user && req.user.role !== 'customer') return res.status(403).json({ message: 'Customer account required.' });
  next();
});
router.post('/create-order', handler(async (req, res) => {
  const setup = await start(req);
  if (setup.complete) return orderResponse(req, res, setup.complete);
  res.json(setup);
}));
router.post('/verify-payment', handler(async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature } = req.body;
  checkSignature(orderId + '|' + paymentId, razorpay_signature, process.env.RAZORPAY_KEY_SECRET);
  await capture(paymentId, orderId, { key: identify(req).key });
  res.json({ success: true, razorpay_payment_id: paymentId, razorpay_order_id: orderId });
}));
module.exports = router;

// Mounted before JSON decoding. Conditional transitions and unique payment IDs
// make replay harmless even for distinct webhook event IDs.
module.exports.webhook = handler(async (req, res) => {
  check(Buffer.isBuffer(req.body), 'Expected JSON.');
  checkSignature(req.body, req.get('x-razorpay-signature'), process.env.RAZORPAY_WEBHOOK_SECRET);
  const { event, payload } = JSON.parse(req.body.toString('utf8'));
  if (event === 'payment.captured' || event === 'order.paid') {
    const payment = payload?.payment?.entity;
    check(payment && typeof payment.order_id === 'string', 'Invalid payment event.');
    if (await require('../models/CheckoutAttempt').exists({ gatewayOrder: payment.order_id })) {
      await capture(payment.id, payment.order_id);
    }
  } else if (['refund.processed', 'refund.failed', 'refund.created'].includes(event)) {
    await require('../services/refunds').reconcile(payload?.refund?.entity);
  }
  res.json({ received: true });
});
