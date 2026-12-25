const Order = require('../models/Order');
const { changed } = require('./realtime');
const { check, stamp } = require('./delivery');

async function reconcile(refund) {
  check(typeof refund?.payment_id === 'string' && /^pay_[A-Za-z0-9]+$/.test(refund.payment_id) &&
    typeof refund.id === 'string' && /^rfnd_[A-Za-z0-9]+$/.test(refund.id), 'Invalid refund identity.');
  const order = await Order.findOne({ paymentId: refund.payment_id, status: 'Cancelled', refundRequestedAt: { $exists: true } });
  if (!order || order.paymentStatus === 'Refunded') return;
  check(refund.currency === 'INR' && refund.amount === Math.round(order.total * 100), 'Full refund amount does not match.', 409);
  const status = { processed: 'Refunded', pending: 'Refund Pending', failed: 'Refund Failed' }[refund.status];
  check(status, 'Unknown refund status.');
  const updated = await Order.findOneAndUpdate({ _id: order.id, $or: [{ refundId: null }, { refundId: refund.id }],
    paymentStatus: status === 'Refunded' ? { $in: ['Refund Pending', 'Refund Failed'] } : 'Refund Pending' },
  { $set: { refundId: refund.id, paymentStatus: status },
    ...(status === 'Refund Pending' ? {} : { $push: { timeline: stamp(status === 'Refunded' ? 'REFUNDED' : 'REFUND_FAILED') } }) },
  { returnDocument: 'after' });
  if (updated) changed(updated, 'refund');
}

async function syncRefund(id) {
  const order = await Order.findOne({ _id: id, status: 'Cancelled', paymentMethod: { $in: ['Card','UPI'] },
    refundRequestedAt: { $exists: true }, paymentStatus: { $in: ['Refund Pending','Refund Failed'] } }).select('+paymentId +refundId');
  check(order && /^pay_[A-Za-z0-9]+$/.test(order.paymentId), 'No eligible refund.', 409);
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret } = process.env;
  check(key && secret && (!key.startsWith('rzp_live_') || process.env.ENABLE_LIVE_REFUNDS === 'true'),
    'Automatic refunds are not configured. Check the payment in Razorpay.', 503);
  const headers = { Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64') };
  const options = { headers, signal: AbortSignal.timeout(8000), redirect: 'error' };
  let url = 'https://api.razorpay.com/v1/';
  if (order.refundId) {
    url += 'refunds/' + encodeURIComponent(order.refundId);
  } else {
    url += 'payments/' + order.paymentId + '/refund';
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    headers['X-Refund-Idempotency'] = 'cn-' + order.id;
    options.body = JSON.stringify({ amount: Math.round(order.total * 100), receipt: order.orderNumber });
  }
  const response = await fetch(url, options);
  check(response.ok, 'Refund is unconfirmed. Check Razorpay and retry reconciliation.', 502);
  const refund = await response.json();
  check(refund.payment_id === order.paymentId && (!order.refundId || refund.id === order.refundId),
    'Refund reference mismatch.', 502);
  await reconcile(refund);
  return Order.findById(id);
}
module.exports = { syncRefund, reconcile };
