const express = require('express');
const Address = require('../models/Address');
const Review = require('../models/Review');
const Order = require('../models/Order');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/security');

const router = express.Router();

router.use(requireAuth);

// Profile
router.put('/profile', async (req, res) => {
  try {
    const { name, phone, address, gender, avatar } = req.body;
    const update = { name, phone, address };
    if (gender) update.gender = gender;
    if (avatar !== undefined) update.avatar = avatar;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      update,
      { new: true, runValidators: true }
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
    if (isDefault) {
      await Address.updateMany({ user: req.user._id }, { isDefault: false });
    }
    const address = await Address.create({
      user: req.user._id,
      label,
      street,
      city,
      pincode,
      phone,
      isDefault: Boolean(isDefault),
    });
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
    order.status = 'Cancelled';
    if (order.paymentStatus === 'Paid') order.paymentStatus = 'Refunded';
    await order.save();
    res.json({ order });
  } catch (err) {
    res.status(400).json({ message: 'Failed to cancel order.', error: err.message });
  }
});

// Clear all customer order history
router.delete('/orders', async (req, res) => {
  try {
    const result = await Order.deleteMany({ user: req.user._id });
    res.json({ message: 'Order history cleared.', deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ message: 'Failed to clear order history.', error: err.message });
  }
});

// Reviews & Ratings
router.post('/reviews', async (req, res) => {
  try {
    const { restaurantId, dishId, orderId, rating, comment } = req.body;
    const review = await Review.create({
      user: req.user._id,
      restaurant: restaurantId || null,
      dish: dishId || null,
      order: orderId || null,
      rating: Number(rating),
      comment,
    });
    res.status(201).json({ review });
  } catch (err) {
    res.status(400).json({ message: 'Failed to submit review.', error: err.message });
  }
});

module.exports = router;
