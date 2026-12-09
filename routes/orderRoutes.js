const express = require('express');
const crypto = require('crypto');
const Dish = require('../models/Dish');
const Order = require('../models/Order');
const Coupon = require('../models/Coupon');
const { optionalAuth, requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

function generateOrderNumber(seed = 'guest') {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto
    .createHmac('sha256', salt)
    .update(`${Date.now()}-${seed}-${Math.random()}`)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
  return `CN-${hash}`;
}

router.post('/', optionalAuth, async (req, res) => {
  try {
    const { items, customerInfo, paymentMethod, promoCode } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    if (!customerInfo || !customerInfo.name || !customerInfo.phone || !customerInfo.address) {
      return res.status(400).json({ message: 'Customer name, phone, and delivery address are required.' });
    }

    const dishIds = items.map((i) => i.dishId || i.dish);
    const dbDishes = await Dish.find({ _id: { $in: dishIds } });
    const dishMap = new Map(dbDishes.map((d) => [String(d._id), d]));

    const orderItems = [];
    let subtotal = 0;

    for (const item of items) {
      const id = String(item.dishId || item.dish);
      const dish = dishMap.get(id);
      if (!dish) {
        return res.status(400).json({ message: `Dish ${id} is no longer available.` });
      }
      const qty = Math.max(1, Number(item.quantity) || 1);
      subtotal += dish.price * qty;
      orderItems.push({
        dish: dish._id,
        name: dish.name,
        price: dish.price,
        quantity: qty,
        image: dish.image,
      });
    }

    const normalizedPromo = (promoCode || '').trim().toUpperCase();
    let discountRate = 0;
    let maxDiscount = 500;
    if (normalizedPromo) {
      const coupon = await Coupon.findOne({ code: normalizedPromo, isActive: true });
      if (coupon && (!coupon.expiresAt || coupon.expiresAt > new Date()) && subtotal >= (coupon.minOrderAmount || 0)) {
        discountRate = coupon.discountPercent / 100;
        maxDiscount = coupon.maxDiscount || 500;
      }
    }
    const discount = Math.min(maxDiscount, Math.round(subtotal * discountRate));
    const discountedSubtotal = Math.max(0, subtotal - discount);
    const deliveryFee = discountedSubtotal >= 499 ? 0 : 40;
    const tax = Math.round(discountedSubtotal * 0.05);
    const total = discountedSubtotal + deliveryFee + tax;
    const resolvedMethod = ['COD', 'Card', 'UPI'].includes(paymentMethod) ? paymentMethod : 'UPI';

    const order = await Order.create({
      orderNumber: generateOrderNumber(req.user ? String(req.user._id) : customerInfo.phone),
      user: req.user ? req.user._id : null,
      customerInfo: {
        name: customerInfo.name.trim(),
        phone: customerInfo.phone.trim(),
        address: customerInfo.address.trim(),
        city: (customerInfo.city || 'Bengaluru').trim(),
        notes: (customerInfo.notes || '').trim(),
      },
      items: orderItems,
      promoCode: discountRate > 0 ? normalizedPromo : '',
      discount,
      subtotal,
      deliveryFee,
      tax,
      total,
      paymentMethod: resolvedMethod,
      paymentStatus: resolvedMethod === 'COD' ? 'Pending' : 'Paid',
      status: 'Placed',
      deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
    });

    res.status(201).json({ order });
  } catch (err) {
    res.status(500).json({ message: 'Failed to place order.', error: err.message });
  }
});

router.get('/my', requireAuth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch orders.', error: err.message });
  }
});

router.get('/track/:orderNumber', optionalAuth, async (req, res) => {
  try {
    const cleanNum = req.params.orderNumber.trim().replace(/^#/, '').toUpperCase();
    const order = await Order.findOne({ orderNumber: cleanNum });
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    const isOwner =
      req.user &&
      (req.user.role === 'admin' || (order.user && String(order.user) === String(req.user._id)));

    if (!isOwner) {
      const masked = order.toObject();
      const rawPhone = masked.customerInfo?.phone || '';
      masked.customerInfo = {
        name: masked.customerInfo?.name ? `${masked.customerInfo.name[0]}***` : 'Guest',
        phone: rawPhone.length > 4 ? `${'*'.repeat(rawPhone.length - 4)}${rawPhone.slice(-4)}` : '****',
        address: masked.customerInfo?.city || 'Hidden',
        city: masked.customerInfo?.city || '',
      };
      delete masked.deliveryOtp;
      return res.json({ order: masked });
    }

    res.json({ order });
  } catch (err) {
    res.status(500).json({ message: 'Failed to track order.', error: err.message });
  }
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true, runValidators: true });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json({ order });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update order status.', error: err.message });
  }
});

module.exports = router;
