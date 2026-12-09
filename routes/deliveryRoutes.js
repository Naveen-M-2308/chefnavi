const express = require('express');
const bcrypt = require('bcryptjs');
const DeliveryPartner = require('../models/DeliveryPartner');
const Order = require('../models/Order');
const User = require('../models/User');
const { requireAuth, requireRole, signToken } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/security');

const router = express.Router();

// Public: Register Delivery Partner
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone, vehicleType, vehicleNumber, zone } = req.body;
    if (!name || !email || !password || !phone) {
      return res.status(400).json({ message: 'Name, email, password, and phone are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      phone: phone.trim(),
      role: 'delivery',
    });

    const partner = await DeliveryPartner.create({
      name: name.trim(),
      phone: phone.trim(),
      vehicleType: vehicleType || 'EV',
      vehicleNumber: vehicleNumber || '',
      zone: zone || 'Indiranagar',
      status: 'Available',
      user: user._id,
    });

    user.deliveryPartnerId = partner._id;
    await user.save();

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON(), partner });
  } catch (err) {
    res.status(500).json({ message: 'Delivery partner registration failed.', error: err.message });
  }
});

// Protected Delivery Partner Routes
router.get('/me/dashboard', requireAuth, requireRole('delivery'), async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(req.user.deliveryPartnerId);
    const orders = await Order.find().sort({ createdAt: -1 });
    const myOrders = orders.filter(
      (o) =>
        String(o.deliveryPartner?.partnerId) === String(req.user.deliveryPartnerId) ||
        o.deliveryPartner?.name === partner?.name
    );

    res.json({
      partner,
      stats: {
        assignedCount: myOrders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled').length,
        completedCount: partner?.completedDeliveries || myOrders.filter((o) => o.status === 'Delivered').length,
        earnings: partner?.earnings || myOrders.filter((o) => o.status === 'Delivered').length * 60,
      },
      orders: myOrders,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load delivery dashboard.', error: err.message });
  }
});

router.put('/me/profile', requireAuth, requireRole('delivery'), async (req, res) => {
  try {
    const partner = await DeliveryPartner.findByIdAndUpdate(
      req.user.deliveryPartnerId,
      req.body,
      { new: true, runValidators: true }
    );
    res.json({ partner });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update profile.', error: err.message });
  }
});

router.patch('/me/orders/:id', requireAuth, requireRole('delivery'), validateObjectId, async (req, res) => {
  try {
    const { deliveryStatus, deliveryOtp } = req.body;
    const [existingOrder, partner] = await Promise.all([
      Order.findById(req.params.id),
      DeliveryPartner.findById(req.user.deliveryPartnerId),
    ]);
    if (!existingOrder) return res.status(404).json({ message: 'Order not found.' });

    const isAssigned =
      (existingOrder.deliveryPartner?.partnerId &&
        String(existingOrder.deliveryPartner.partnerId) === String(req.user.deliveryPartnerId)) ||
      (partner?.name && existingOrder.deliveryPartner?.name === partner.name);
    if (!isAssigned) {
      return res.status(403).json({ message: 'Access denied: order is not assigned to you.' });
    }

    if (deliveryStatus === 'Delivered' && existingOrder.deliveryOtp) {
      if (String(deliveryOtp || '').trim() !== existingOrder.deliveryOtp) {
        return res.status(400).json({ message: 'Invalid Delivery OTP. Ask the customer for the 4-digit OTP.' });
      }
    }

    const update = { deliveryStatus };

    if (deliveryStatus === 'Order Accepted') update.status = 'Out for Delivery';
    if (deliveryStatus === 'Delivered') {
      update.status = 'Delivered';
      update.paymentStatus = 'Paid';
    }

    const order = await Order.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });

    if (deliveryStatus === 'Delivered' && req.user.deliveryPartnerId) {
      await DeliveryPartner.findByIdAndUpdate(req.user.deliveryPartnerId, {
        $inc: { completedDeliveries: 1, earnings: 60 },
        status: 'Available',
      });
    }

    res.json({ order });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update delivery status.', error: err.message });
  }
});

module.exports = router;
