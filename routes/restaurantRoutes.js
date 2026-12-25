const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Restaurant = require('../models/Restaurant');
const Dish = require('../models/Dish');
const Order = require('../models/Order');
const Review = require('../models/Review');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateObjectId, authLimiter } = require('../middleware/security');

const router = express.Router();
const { handler, check, changeKitchen } = require('../services/delivery');
const { changed } = require('../services/realtime');
const { point } = require('../models/GeoPoint');

const menuFields = ['name', 'description', 'category', 'price', 'originalPrice', 'prepTime',
  'calories', 'isVeg', 'isSpicy', 'image', 'tags', 'inStock'];
const menuData = body => Object.fromEntries(menuFields.filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]]));
function kitchenView(o) {
  const view = { _id: o._id, orderNumber: o.orderNumber, status: o.status, deliveryStatus: o.deliveryStatus,
    createdAt: o.createdAt, items: o.items, total: o.total, paymentStatus: o.paymentStatus,
    customerInfo: { name: o.customerInfo.name, address: o.customerInfo.city } };
  if (o.status === 'Out for Delivery' && ['Pending Assignment', 'Order Accepted', 'Going to Restaurant', 'Reached Restaurant'].includes(o.deliveryStatus)) {
    view.pickupOtp = o.pickupOtp;
  }
  return view;
}

// Public: Browse approved restaurants
router.get('/', async (_req, res) => {
  try {
    const restaurants = await Restaurant.find({ isApproved: { $ne: false } }).select('-owner -fssaiNumber').sort({ rating: -1 });
    res.json({ restaurants });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurants.', error: err.message });
  }
});

// Public: Register a new Restaurant + Owner account
router.post('/register', authLimiter, async (req, res) => {
  try {
    const { ownerName, email, password, restaurantName, branchCode, address, city, phone, cuisineType, fssaiNumber } = req.body;
    if (!ownerName || !email || !password || !restaurantName || !address || !phone) {
      return res.status(400).json({ message: 'All required restaurant fields must be filled.' });
    }
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Password must be at least 8 characters and at most 72 bytes.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const verification = await require('../models/OTPVerification').findOneAndUpdate({
      _id: req.body.verificationId || null, email: email.toLowerCase().trim(), role: 'restaurant',
      verified: true, expiresAt: { $gt: new Date() },
    }, { expiresAt: new Date() });
    if (!verification) return res.status(403).json({ message: 'Verify your restaurant email first.' });
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);
    const user = await User.create({
      name: ownerName.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      phone: phone.trim(),
      address: address.trim(),
      role: 'restaurant',
      partnerApproved: false,
    });

    const code = (branchCode || `CN-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
    const restaurant = await Restaurant.create({
      name: restaurantName.trim(),
      branchCode: code,
      address: address.trim(),
      city: city || '',
      phone: phone.trim(),
      cuisineType: cuisineType || 'Multi-Cuisine Gourmet',
      fssaiNumber: (fssaiNumber || '').trim(),
      owner: user._id,
      isOpen: true,
      isApproved: false,
    });

    user.restaurantId = restaurant._id;
    await user.save();

    res.status(201).json({
      pendingApproval: true,
      message: 'Account created! Waiting for Admin approval before you can access the Partners Portal.',
      user: user.toSafeJSON(),
      restaurant,
    });
  } catch (err) {
    res.status(500).json({ message: 'Restaurant registration failed.', error: err.message });
  }
});

router.use('/me', requireAuth, requireRole('restaurant'), (req, res, next) => {
  if (!req.user.restaurantId) return res.status(403).json({ message: 'Missing restaurant profile.' });
  next();
});

// Restaurant Dashboard (Protected)
router.get('/me/dashboard', async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.user.restaurantId);
    const [dishes, orders] = await Promise.all([
      Dish.find({ restaurant: req.user.restaurantId }),
      Order.find({ restaurant: req.user.restaurantId }).select('-deliveryOtp').sort({ createdAt: -1 }),
    ]);

    const revenue = orders
      .filter((o) => o.status !== 'Cancelled' && o.paymentStatus === 'Paid')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    res.json({
      restaurant,
      stats: {
        totalDishes: dishes.length,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => o.status === 'Placed').length,
        revenue,
      },
      recentOrders: orders.slice(0, 8).map(kitchenView),
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurant dashboard.', error: err.message });
  }
});

router.put('/me/profile', async (req, res) => {
  try {
    const allowed = ['name','phone','address','city','openHours','isOpen','cuisineType','image'];
    const update = Object.fromEntries(allowed.filter(k => k in req.body).map(k => [k, req.body[k]]));
    if (req.body.pickupLocation) {
      const geo = point(req.body.pickupLocation);
      if (!geo && (req.body.pickupLocation.lat != null || req.body.pickupLocation.lng != null)) {
        return res.status(400).json({ message: 'Invalid pickup coordinates.' });
      }
      update.pickupLocation = req.body.pickupLocation;
      update.geo = geo;
    }
    const restaurant = await Restaurant.findByIdAndUpdate(
      req.user.restaurantId,
      update,
      { returnDocument: 'after', runValidators: true }
    );
    if (update.geo) {
      await Order.updateMany({ restaurant: restaurant._id, status: { $in: ['Placed','Preparing','Out for Delivery'] },
        pickupLocation: null }, { pickupLocation: update.geo });
    }
    res.json({ restaurant });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update restaurant profile.', error: err.message });
  }
});

router.get('/me/dishes', async (req, res) => {
  try {
    const dishes = await Dish.find({
      restaurant: req.user.restaurantId,
    }).sort({ createdAt: -1 });
    res.json({ dishes });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dishes.', error: err.message });
  }
});

router.post('/me/dishes', async (req, res) => {
  try {
    const slug =
      req.body.slug ||
      `${req.body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    const dish = await Dish.create({
      ...menuData(req.body),
      slug,
      restaurant: req.user.restaurantId,
    });
    res.status(201).json({ dish });
  } catch (err) {
    res.status(400).json({ message: 'Failed to add dish.', error: err.message });
  }
});

router.put('/me/dishes/:id', validateObjectId, async (req, res) => {
  try {
    const dish = await Dish.findOneAndUpdate({ _id: req.params.id, restaurant: req.user.restaurantId }, { $set: menuData(req.body) }, { returnDocument: 'after', runValidators: true });
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    res.json({ dish });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update dish.', error: err.message });
  }
});

router.delete('/me/dishes/:id', validateObjectId, async (req, res) => {
  try {
    const dish = await Dish.findOneAndDelete({ _id: req.params.id, restaurant: req.user.restaurantId });
    if (!dish) return res.status(404).json({ message: 'Dish not found.' });
    res.json({ message: 'Dish deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete dish.', error: err.message });
  }
});

router.get('/me/orders', async (req, res) => {
  try {
    const orders = await Order.find({ restaurant: req.user.restaurantId }).select('-deliveryOtp').sort({ createdAt: -1 });
    res.json({ orders: orders.map(kitchenView) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load orders.', error: err.message });
  }
});

router.patch('/me/orders/:id', validateObjectId, handler(async (req, res) => {
  check(req.user.restaurantId, 'Missing restaurant profile.', 403);
  const order = await changeKitchen(req.params.id, req.body.status, req.user.restaurantId);
  changed(order);
  res.json({ order: kitchenView(order) });
}));

router.post('/me/orders/:id/pickup-otp/refresh', validateObjectId, handler(async (req, res) => {
  const order = await Order.findOneAndUpdate({ _id: req.params.id, restaurant: req.user.restaurantId,
    status: 'Out for Delivery', deliveryStatus: { $in: ['Pending Assignment', 'Order Accepted', 'Going to Restaurant', 'Reached Restaurant'] } },
    { pickupOtp: String(crypto.randomInt(1000,10000)), pickupAttempts: 0 }, { returnDocument: 'after' });
  check(order, 'Refresh the code only before pickup.', 409);
  changed(order, 'pickup-code');
  res.json({ order: kitchenView(order) });
}));

// Public: Single restaurant details + menu + reviews
router.get('/:id', validateObjectId, async (req, res) => {
  try {
    const restaurant = await Restaurant.findOne({ _id: req.params.id, isApproved: { $ne: false } }).select('-owner -fssaiNumber');
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
    const [dishes, reviews] = await Promise.all([
      Dish.find({ restaurant: restaurant._id, inStock: true }),
      Review.find({ restaurant: restaurant._id }).populate('user', 'name').sort({ createdAt: -1 }),
    ]);
    res.json({ restaurant, dishes, reviews });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurant.', error: err.message });
  }
});

module.exports = router;
