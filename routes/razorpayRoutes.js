const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');

const router = express.Router();

function getRazorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    return null;
  }
  return new Razorpay({ key_id, key_secret });
}

// STEP 1: Create Razorpay Order
router.post('/create-order', async (req, res) => {
  try {
    const client = getRazorpayClient();
    if (!client) {
      return res.status(500).json({ message: 'Razorpay credentials not configured on server.' });
    }

    const amount = Number(req.body.amount);
    const currency = req.body.currency || 'INR';
    const receipt = req.body.receipt || `rcpt_${Date.now()}`;

    if (!Number.isFinite(amount) || amount < 100) {
      return res.status(400).json({ message: 'Amount must be at least 100 paise (INR 1).' });
    }

    const order = await client.orders.create({
      amount: Math.round(amount),
      currency,
      receipt,
    });

    res.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err) {
    const status = err.statusCode === 401 ? 401 : 500;
    res.status(status).json({
      message: err.error?.description || err.message || 'Failed to create Razorpay order.',
    });
  }
});

// STEP 3: Verify Razorpay Payment Signature
router.post('/verify-payment', (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay payment verification fields.' });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return res.status(500).json({ message: 'Razorpay secret not configured on server.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Invalid payment signature.' });
    }

    res.json({
      success: true,
      message: 'Payment verified successfully.',
      razorpay_payment_id,
      razorpay_order_id,
    });
  } catch (err) {
    res.status(500).json({ message: 'Payment verification failed.', error: err.message });
  }
});

module.exports = router;
