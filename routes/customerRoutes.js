const express = require('express');
const Address = require('../models/Address');
const Review = require('../models/Review');
const Order = require('../models/Order');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/security');
const { addressSnapshot } = require('../services/delivery');

const router = express.Router();

router.use(requireAuth, require('../middleware/auth').requireRole('customer'));

const avatarValid = (value) =>
  value === '' ||
  (typeof value === 'string' &&
    ((value.length <= 500 && /^https?:\/\//i.test(value)) ||
      (value.length < 360000 && /^data:image\/(jpeg|png|webp);base64,(\/9j\/|iVBORw0KGgo|UklGR)[a-zA-Z0-9+/=]+$/.test(value))));

// Profile
router.put('/profile', async (req, res) => {
  try {
    const { name, phone, address, gender, avatar } = req.body;
    const update = {};
    if (typeof name === 'string' && name.trim()) update.name = name.trim().slice(0, 120);
    if (typeof phone === 'string') update.phone = phone.trim().slice(0, 30);
    if (typeof address === 'string') update.address = address.trim().slice(0, 300);
    if (['male', 'female', 'other', 'prefer_not_to_say', ''].includes(gender)) update.gender = gender;
    if (avatar !== undefined) {
      if (!avatarValid(avatar)) return res.status(400).json({ message: 'Invalid avatar format or size.' });
      update.avatar = avatar;
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      update,
      { returnDocument: 'after', runValidators: true }
    );
    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update profile.', error: err.message });
  }
});

// Multiple Addresses
router.get('/addresses', async (req, res) => {
  try {
    const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
    res.json({ addresses });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load addresses.', error: err.message });
  }
});

router.post('/addresses', async (req, res) => {
  try {
    const { label, street, city, pincode, phone, isDefault } = req.body;
    const pin = req.body.deliveryLocation ? addressSnapshot(req.body.deliveryLocation) : undefined;
    const address = await Address.create({
      user: req.user._id,
      label,
      street: pin?.street || street,
      city: pin?.city || city,
      pincode: pin?.postalCode || pincode,
      deliveryLocation: pin,
      phone,
      isDefault: Boolean(isDefault),
    });
    if (isDefault) {
      await Address.updateMany({ user: req.user._id, _id: { $ne: address._id } }, { isDefault: false });
    }
    res.status(201).json({ address });
  } catch (err) {
    res.status(400).json({ message: 'Failed to save address.', error: err.message });
  }
});

router.delete('/addresses/:id', validateObjectId, async (req, res) => {
  try {
    await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ message: 'Address removed.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete address.', error: err.message });
  }
});

// Cancel Order (only if status is Placed)
router.patch('/orders/:id/cancel', validateObjectId, async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.status !== 'Placed') {
      return res.status(400).json({ message: 'Only newly placed orders can be cancelled.' });
    }
    const updated = await require('../services/delivery').changeKitchen(order._id, 'Cancelled');
    require('../services/realtime').changed(updated);
    res.json({ order: require('../services/delivery').safeOrder(updated, true) });
  } catch (err) {
    res.status(400).json({ message: 'Failed to cancel order.', error: err.message });
  }
});

// Clear all customer order history
router.delete('/orders', async (req, res) => {
  try {
    const result = await Order.updateMany({ user: req.user._id, status: { $in: ['Delivered', 'Cancelled'] } }, { historyHidden: true });
    res.json({ message: 'Completed order history hidden.', hiddenCount: result.modifiedCount });
  } catch (err) {
    res.status(500).json({ message: 'Failed to clear order history.', error: err.message });
  }
});

// Reviews & Ratings
router.post('/reviews', async (req, res) => {
  try {
    const { restaurantId, dishId, orderId, rating, comment } = req.body;
    const score = Number(rating);
    if (!Number.isFinite(score) || score < 1 || score > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
    }
    if (orderId) {
      if (!require('mongoose').Types.ObjectId.isValid(orderId)) {
        return res.status(400).json({ message: 'Invalid order ID.' });
      }
      const owned = await Order.exists({ _id: orderId, user: req.user._id, status: 'Delivered' });
      if (!owned) {
        return res.status(403).json({ message: 'Only delivered orders you placed can be reviewed.' });
      }
    } else {
      const hasDelivered = await Order.exists({ user: req.user._id, status: 'Delivered' });
      if (!hasDelivered) {
        return res.status(403).json({ message: 'Complete a delivered order before submitting a review.' });
      }
    }
    const review = await Review.create({
      user: req.user._id,
      restaurant: restaurantId || null,
      dish: dishId || null,
      order: orderId || null,
      rating: score,
      comment: typeof comment === 'string' ? comment.trim().slice(0, 600) : '',
    });
    res.status(201).json({ review });
  } catch (err) {
    res.status(400).json({ message: 'Failed to submit review.', error: err.message });
  }
});

module.exports = router;
