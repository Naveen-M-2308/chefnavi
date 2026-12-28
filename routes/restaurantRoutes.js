const express = require('express');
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
const { restaurantView, pickupChanges, fillMissingPickups } = require('../services/restaurantPickup');
const { normalizeIndianPhone, validateTamilNaduPinCode } = require('../services/restaurantValidation');
const { MAX_IMAGE_BYTES, detectImageType, uploadSingleImageMiddleware, uploadImageBuffer, destroyImageAsset } = require('../services/imageUpload');

const menuFields = ['name', 'description', 'category', 'price', 'originalPrice', 'prepTime',
  'calories', 'isVeg', 'isSpicy', 'image', 'imagePublicId', 'tags', 'inStock'];
const menuData = body => Object.fromEntries(menuFields.filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]]));
function kitchenView(o) {
  const view = { _id: o._id, orderNumber: o.orderNumber, status: o.status, deliveryStatus: o.deliveryStatus,
    createdAt: o.createdAt, items: o.items, total: o.total, paymentStatus: o.paymentStatus,
    customerInfo: { name: o.customerInfo.name, address: o.customerInfo.city } };
  if (o.status === 'Out for Delivery' && ['Pending Assignment', 'Order Accepted', 'Going to Restaurant', 'Reached Restaurant'].includes(o.deliveryStatus)) {
    view.pickupOtp = o.pickupOtp;
    if (o.deliveryPartner?.partnerId && o.riderLocation?.updatedAt > new Date(Date.now() - 90000)) {
      view.approach = { pickup: require('../models/GeoPoint').latLng(o.pickupLocation), fix: o.riderLocation };
    }
  }
  return view;
}

// Public: Browse approved restaurants
router.get('/', async (_req, res) => {
  try {
    const restaurants = await Restaurant.find({ isApproved: { $ne: false }, applicationStatus: { $nin: ['rejected', 'suspended'] } })
      .select('-owner -fssaiNumber -rejectionReason -rejectedBy -approvalHistory')
      .sort({ rating: -1 });
    res.json({ restaurants: restaurants.map(restaurantView) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurants.', error: err.message });
  }
});

// Public: Register a new Restaurant + Owner account
router.post('/register', authLimiter, async (req, res) => {
  try {
    const { ownerName, email, password, restaurantName, branchCode, address, city, pinCode, phone, cuisineType, fssaiNumber } = req.body;
    if (!ownerName || !email || !password || !restaurantName || !address || !phone || !pinCode) {
      return res.status(400).json({ message: 'All required restaurant fields (including 6-digit PIN code) must be filled.' });
    }
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ message: 'Password must be at least 8 characters and at most 72 bytes.' });
    }
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number (+91).' });
    }
    const cleanPin = validateTamilNaduPinCode(pinCode);
    if (!cleanPin) {
      return res.status(400).json({ message: 'Enter a valid 6-digit Tamil Nadu PIN code (starts with 6).' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    const dupPhone = await User.findOne({ role: 'restaurant', normalizedPhone });
    if (dupPhone) {
      return res.status(409).json({ message: 'A restaurant account with this phone number already exists.' });
    }

    const verification = await require('../models/OTPVerification').findOneAndUpdate({
      _id: req.body.verificationId || null, email: email.toLowerCase().trim(), role: 'restaurant',
      verified: true, expiresAt: { $gt: new Date() },
    }, { expiresAt: new Date() });
    if (!verification) return res.status(403).json({ message: 'Verify your restaurant email first.' });
    const { hashPassword } = require('../services/crypto');
    if (Buffer.byteLength(String(password || ''), 'utf8') > 72) {
      return res.status(400).json({ message: 'Password must be at most 72 bytes.' });
    }
    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name: ownerName.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      phone: normalizedPhone,
      normalizedPhone,
      address: address.trim(),
      role: 'restaurant',
      partnerApproved: false,
    });

    const { point, latLng } = require('../models/GeoPoint');
    const pickupGeo = req.body.pickupLocation ? point(req.body.pickupLocation) : null;
    const code = (branchCode || `CN-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
    const restaurant = await Restaurant.create({
      name: restaurantName.trim(),
      branchCode: code,
      address: address.trim(),
      ...(pickupGeo ? { geo: pickupGeo, pickupLocation: latLng(pickupGeo) } : {}),
      city: city || '',
      pinCode: cleanPin,
      phone: normalizedPhone,
      cuisineType: cuisineType || 'Multi-Cuisine Gourmet',
      fssaiNumber: (fssaiNumber || '').trim(),
      owner: user._id,
      isOpen: true,
      isApproved: false,
      applicationStatus: 'pending',
      approvalHistory: [{ status: 'pending', actedAt: new Date() }],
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
    if (err?.code === 11000) {
      return res.status(409).json({ message: 'A restaurant account with this email or phone number already exists.' });
    }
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
      restaurant: restaurantView(restaurant),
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
    const allowed = ['name', 'phone', 'address', 'city', 'pinCode', 'openHours', 'isOpen', 'cuisineType', 'image', 'logoUrl', 'logoPublicId', 'coverImage', 'coverPublicId'];
    const update = Object.fromEntries(allowed.filter(k => k in req.body).map(k => [k, req.body[k]]));
    if ('pinCode' in update && update.pinCode !== '') {
      const cleanPin = validateTamilNaduPinCode(update.pinCode);
      if (!cleanPin) return res.status(400).json({ message: 'Enter a valid 6-digit Tamil Nadu PIN code (starts with 6).' });
      update.pinCode = cleanPin;
    }
    if ('phone' in update && update.phone !== '') {
      const cleanPhone = normalizeIndianPhone(update.phone);
      if (!cleanPhone) return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number (+91).' });
      update.phone = cleanPhone;
    }
    Object.assign(update, pickupChanges(req.body));
    const restaurant = await Restaurant.findByIdAndUpdate(
      req.user.restaurantId,
      update,
      { returnDocument: 'after', runValidators: true }
    );
    if (!restaurant) return res.status(404).json({ message: 'Restaurant profile not found.' });
    if (update.geo) await fillMissingPickups(restaurant);
    res.json({ restaurant: restaurantView(restaurant) });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ message: err.message });
    res.status(400).json({ message: 'Failed to update restaurant profile.', error: err.message });
  }
});

router.put('/me/resubmit', async (req, res) => {
  try {
    const rest = await Restaurant.findById(req.user.restaurantId);
    if (!rest) return res.status(404).json({ message: 'Restaurant not found.' });
    if (rest.applicationStatus !== 'rejected') {
      return res.status(409).json({ message: 'Only rejected applications can be resubmitted.' });
    }
    const allowed = ['name', 'address', 'city', 'pinCode', 'phone', 'cuisineType', 'fssaiNumber', 'openHours'];
    const update = Object.fromEntries(allowed.filter(k => k in req.body).map(k => [k, req.body[k]]));
    if ('pinCode' in update) {
      const cleanPin = validateTamilNaduPinCode(update.pinCode);
      if (!cleanPin) return res.status(400).json({ message: 'Enter a valid 6-digit Tamil Nadu PIN code (starts with 6).' });
      update.pinCode = cleanPin;
    }
    if ('phone' in update) {
      const cleanPhone = normalizeIndianPhone(update.phone);
      if (!cleanPhone) return res.status(400).json({ message: 'Enter a valid 10-digit Indian mobile number (+91).' });
      update.phone = cleanPhone;
    }
    const updated = await Restaurant.findByIdAndUpdate(
      rest._id,
      {
        $set: { ...update, applicationStatus: 'pending', isApproved: false, rejectionReason: '' },
        $push: { approvalHistory: { status: 'resubmitted', reason: '', actedBy: req.user._id, actedAt: new Date() } },
      },
      { returnDocument: 'after', runValidators: true }
    );
    await User.updateOne({ _id: req.user._id }, { partnerApproved: false });
    res.json({ restaurant: updated, message: 'Application resubmitted for Admin review.' });
  } catch (err) {
    res.status(400).json({ message: 'Failed to resubmit application.', error: err.message });
  }
});

router.post('/me/upload', authLimiter, uploadSingleImageMiddleware, async (req, res) => {
  try {
    if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.buffer.length === 0) {
      return res.status(400).json({ message: 'Attach an image file in the "image" field.' });
    }
    if (req.file.buffer.length > MAX_IMAGE_BYTES) {
      return res.status(413).json({ message: 'Image must be 5 MB or smaller.' });
    }
    const detected = detectImageType(req.file.buffer);
    if (!detected) {
      return res.status(400).json({ message: 'Unsupported or invalid image format. Upload JPEG, PNG, or WebP.' });
    }
    const rawType = String(req.body?.assetType || 'dish').trim();
    const assetType = ['logo', 'cover', 'dish'].includes(rawType) ? rawType : 'dish';
    const folder = `chefnavi/restaurants/${req.user.restaurantId}/${assetType}`;
    const uploaded = await uploadImageBuffer(req.file.buffer, detected.mime, folder);
    res.status(201).json(uploaded);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Image upload failed.' });
  }
});

router.delete('/me/upload', async (req, res) => {
  try {
    const { publicId } = req.body || {};
    const prefix = `chefnavi/restaurants/${req.user.restaurantId}/`;
    if (!publicId || !String(publicId).startsWith(prefix)) {
      return res.status(403).json({ message: 'Cannot delete assets outside your restaurant.' });
    }
    const deleted = await destroyImageAsset(publicId);
    res.json({ deleted });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete image.', error: err.message });
  }
});

router.use(['/me/dishes', '/me/orders'], async (req, res, next) => {
  const rest = await Restaurant.findById(req.user.restaurantId).select('isApproved applicationStatus');
  if (!req.user.partnerApproved || rest?.isApproved === false || rest?.applicationStatus === 'rejected') {
    return res.status(403).json({ message: 'Approved restaurant status is required for menu and order operations.' });
  }
  next();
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
    const restaurant = await Restaurant.findOne({
      _id: req.params.id,
      isApproved: { $ne: false },
      applicationStatus: { $nin: ['rejected', 'suspended'] },
    }).select('-owner -fssaiNumber -rejectionReason -rejectedBy -approvalHistory');
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
    const [dishes, reviews] = await Promise.all([
      Dish.find({ restaurant: restaurant._id, inStock: true }),
      Review.find({ restaurant: restaurant._id }).populate('user', 'name').sort({ createdAt: -1 }),
    ]);
    const view = restaurantView(restaurant);
    res.json({ restaurant: view, dishes: dishes.map(dish => ({ ...dish.toObject(), deliveryAvailable: view.deliveryAvailable })), reviews });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load restaurant.', error: err.message });
  }
});

module.exports = router;
