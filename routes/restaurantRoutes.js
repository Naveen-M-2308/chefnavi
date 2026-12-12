const express = require('express');
const bcrypt = require('bcryptjs');
const Restaurant = require('../models/Restaurant');
const Dish = require('../models/Dish');
const Order = require('../models/Order');
const Review = require('../models/Review');
const User = require('../models/User');
const { requireAuth, requireRole, signToken } = require('../middleware/auth');
const { validateObjectId } = require('../middleware/security');

const router = express.Router();

// Public: Browse approved restaurants
router.get('/', async (_req, res) => {
  try {
    const restaurants = await Restaurant.find({ isApproved: { $ne: false } }).sort({ rating: -1 });
    res.json({ restaurants });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurants.', error: err.message });
  }
});

// Public: Register a new Restaurant + Owner account
router.post('/register', async (req, res) => {
  try {
    const { ownerName, email, password, restaurantName, branchCode, address, city, phone, cuisineType, fssaiNumber } = req.body;
    if (!ownerName || !email || !password || !restaurantName || !address || !phone) {
      return res.status(400).json({ message: 'All required restaurant fields must be filled.' });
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
      name: ownerName.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      phone: phone.trim(),
      address: address.trim(),
      role: 'restaurant',
    });

    const code = (branchCode || `CN-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
    const restaurant = await Restaurant.create({
      name: restaurantName.trim(),
      branchCode: code,
      address: address.trim(),
      city: city || 'Bengaluru',
      phone: phone.trim(),
      cuisineType: cuisineType || 'Multi-Cuisine Gourmet',
      fssaiNumber: (fssaiNumber || '').trim(),
      owner: user._id,
      isOpen: true,
      isApproved: true,
    });

    user.restaurantId = restaurant._id;
    await user.save();

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON(), restaurant });
  } catch (err) {
    res.status(500).json({ message: 'Restaurant registration failed.', error: err.message });
  }
});

// Restaurant Dashboard (Protected)
router.get('/me/dashboard', requireAuth, requireRole('restaurant'), async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.user.restaurantId);
    const [dishes, orders] = await Promise.all([
      Dish.find({ $or: [{ restaurant: req.user.restaurantId }, { restaurant: null }] }),
      Order.find().sort({ createdAt: -1 }),
    ]);

    const revenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    res.json({
      restaurant,
      stats: {
        totalDishes: dishes.length,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => o.status === 'Placed').length,
        revenue,
      },
      recentOrders: orders.slice(0, 8),
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurant dashboard.', error: err.message });
  }
});

router.put('/me/profile', requireAuth, requireRole('restaurant'), async (req, res) => {
  try {
    const restaurant = await Restaurant.findByIdAndUpdate(
      req.user.restaurantId,
      req.body,
      { new: true, runValidators: true }
    );
    res.json({ restaurant });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update restaurant profile.', error: err.message });
  }
});

router.get('/me/dishes', requireAuth, requireRole('restaurant'), async (req, res) => {
  try {
    const dishes = await Dish.find({
      $or: [{ restaurant: req.user.restaurantId }, { restaurant: null }],
    }).sort({ createdAt: -1 });
    res.json({ dishes });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dishes.', error: err.message });
  }
});

router.post('/me/dishes', requireAuth, requireRole('restaurant'), async (req, res) => {
  try {
    const slug =
      req.body.slug ||
      `${req.body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const dish = await Dish.create({
      ...req.body,
      slug,
      restaurant: req.user.restaurantId,
    });
    res.status(201).json({ dish });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add dish.', error: err.message });
  }
});

router.put('/me/dishes/:id', requireAuth, requireRole('restaurant'), validateObjectId, async (req, res) => {
  try {
    const dish = await Dish.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    res.json({ dish });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update dish.', error: err.message });
  }
});

router.delete('/me/dishes/:id', requireAuth, requireRole('restaurant'), validateObjectId, async (req, res) => {
  try {
    await Dish.findByIdAndDelete(req.params.id);
    res.json({ message: 'Dish deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete dish.', error: err.message });
  }
});

router.get('/me/orders', requireAuth, requireRole('restaurant'), async (req, res) => {
  try {
    const orders = await Order.find({
      $or: [{ restaurant: req.user.restaurantId }, { restaurant: null }],
    }).sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load orders.', error: err.message });
  }
});

router.patch('/me/orders/:id', requireAuth, requireRole('restaurant'), validateObjectId, async (req, res) => {
  try {
    const { status } = req.body;
    const existing = await Order.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Order not found.' });
    if (existing.restaurant && String(existing.restaurant) !== String(req.user.restaurantId)) {
      return res.status(403).json({ message: 'Access denied: order belongs to another restaurant.' });
    }
    existing.status = status;
    await existing.save();
    res.json({ order: existing });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update order status.', error: err.message });
  }
});

// Public: Single restaurant details + menu + reviews
router.get('/:id', validateObjectId, async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
    const [dishes, reviews] = await Promise.all([
      Dish.find({ $or: [{ restaurant: restaurant._id }, { restaurant: null }], inStock: true }),
      Review.find({ restaurant: restaurant._id }).populate('user', 'name').sort({ createdAt: -1 }),
    ]);
    res.json({ restaurant, dishes, reviews });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurant.', error: err.message });
  }
});

module.exports = router;
