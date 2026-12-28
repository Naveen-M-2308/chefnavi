const express = require('express');
const PDFDocument = require('pdfkit');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateObjectId, escapeRegex } = require('../middleware/security');
const Dish = require('../models/Dish');
const Order = require('../models/Order');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const { restaurantView, pickupChanges, fillMissingPickups } = require('../services/restaurantPickup');
const Category = require('../models/Category');
const DeliveryPartner = require('../models/DeliveryPartner');
const Coupon = require('../models/Coupon');

const router = express.Router();

router.use(requireAuth, requireAdmin);

// 1. Dashboard Overview
router.get('/dashboard', async (_req, res) => {
  try {
    const dayAgo = new Date(Date.now() - 86400000);
    const [
      agg,
      recentOrders,
      dishesCount,
      customersCount,
      restaurantsCount,
      categoriesCount,
      ridersCount,
      securityEvents,
    ] = await Promise.all([
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            totalRevenue: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ['$status', 'Cancelled'] }, { $eq: ['$paymentStatus', 'Paid'] }] },
                  { $ifNull: ['$total', 0] },
                  0,
                ],
              },
            },
            refundReview: {
              $sum: { $cond: [{ $in: ['$paymentStatus', ['Refund Pending', 'Refund Failed']] }, 1, 0] },
            },
            placed: { $sum: { $cond: [{ $eq: ['$status', 'Placed'] }, 1, 0] } },
            preparing: { $sum: { $cond: [{ $eq: ['$status', 'Preparing'] }, 1, 0] } },
            outForDelivery: { $sum: { $cond: [{ $eq: ['$status', 'Out for Delivery'] }, 1, 0] } },
            delivered: { $sum: { $cond: [{ $eq: ['$status', 'Delivered'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } },
            upi: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ['$status', 'Cancelled'] }, { $eq: ['$paymentStatus', 'Paid'] }, { $eq: ['$paymentMethod', 'UPI'] }] },
                  { $ifNull: ['$total', 0] },
                  0,
                ],
              },
            },
            card: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ['$status', 'Cancelled'] }, { $eq: ['$paymentStatus', 'Paid'] }, { $eq: ['$paymentMethod', 'Card'] }] },
                  { $ifNull: ['$total', 0] },
                  0,
                ],
              },
            },
            cod: {
              $sum: {
                $cond: [
                  { $and: [{ $ne: ['$status', 'Cancelled'] }, { $eq: ['$paymentStatus', 'Paid'] }, { $eq: ['$paymentMethod', 'COD'] }] },
                  { $ifNull: ['$total', 0] },
                  0,
                ],
              },
            },
          },
        },
      ]),
      Order.find().sort({ createdAt: -1 }).limit(6).lean(),
      Dish.countDocuments(),
      User.countDocuments({ role: 'customer' }),
      Restaurant.countDocuments(),
      Category.countDocuments(),
      DeliveryPartner.countDocuments(),
      require('../models/AuditEvent').countDocuments({
        at: { $gte: dayAgo },
        route: /^(admin|razorpay|verify-payment|create-order):/,
        status: { $gte: 400 },
      }),
    ]);

    const s = agg[0] || {};
    res.json({
      stats: {
        securityEvents,
        refundReview: s.refundReview || 0,
        totalRevenue: s.totalRevenue || 0,
        totalOrders: s.totalOrders || 0,
        customersCount,
        dishesCount,
        restaurantsCount,
        categoriesCount,
        ridersCount,
      },
      statusCounts: {
        Placed: s.placed || 0,
        Preparing: s.preparing || 0,
        'Out for Delivery': s.outForDelivery || 0,
        Delivered: s.delivered || 0,
        Cancelled: s.cancelled || 0,
      },
      paymentBreakdown: {
        UPI: s.upi || 0,
        Card: s.card || 0,
        COD: s.cod || 0,
      },
      recentOrders,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dashboard.', error: err.message });
  }
});

// 2. Dishes Management (Admin sees all dishes including out-of-stock)
router.get('/dishes', async (_req, res) => {
  try {
    const dishes = await Dish.find().sort({ createdAt: -1 });
    res.json({ dishes });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch dishes.', error: err.message });
  }
});

// 3. Orders Management & Status Updates
router.get('/orders', async (req, res) => {
  try {
    const { status, search } = req.query;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const page = Math.max(1, Number(req.query.page) || 1);
    const filter = {};
    if (status && status !== 'All') filter.status = status;
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim().slice(0, 80)), 'i');
      filter.$or = [
        { orderNumber: rx },
        { 'customerInfo.name': rx },
        { 'customerInfo.phone': rx },
      ];
    }
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, total, page, limit });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch orders.', error: err.message });
  }
});

const { handler, check, changeKitchen, active } = require('../services/delivery');
const { assign, release, nearbyRiders, stats } = require('../services/dispatch');
const { Settings, settings } = require('../models/Dispatch');
const { changed, refreshRider } = require('../services/realtime');


router.patch('/orders/:id', validateObjectId, handler(async (req, res) => {
  check(req.body.paymentStatus === undefined, 'Payment status is updated only by confirmed payments, refunds or COD collection.', 403);
  const { status, deliveryPartner } = req.body;
  const current = await Order.findById(req.params.id);
  check(current, 'Order unavailable.', 404);
  let order;
  if (deliveryPartner !== undefined) {
    if (deliveryPartner.partnerId) order = await assign(current._id, deliveryPartner.partnerId, true);
    else {
      check(current.deliveryPartner?.partnerId, 'No assigned rider.', 409);
      order = await release(current._id, current.deliveryPartner.partnerId);
    }
  } else if (status) {
    order = await changeKitchen(current._id, status);
  } else {
    check(false, 'Select a supported order action.');
  }
  changed(order, 'order', current.deliveryPartner?.partnerId || order.deliveryPartner?.partnerId);
  res.json({ order });
}));

router.get('/security', handler(async (_req, res) => {
  const events = await require('../models/AuditEvent').find().sort('-at').limit(100);
  res.json({ events });
}));
router.post('/orders/:id/refund', validateObjectId, handler(async (req, res) => {
  const order = await require('../services/refunds').syncRefund(req.params.id);
  res.json({ order });
}));

router.get('/dispatch', handler(async (req, res) => {
  const [config, partners, orders, users] = await Promise.all([
    settings(), DeliveryPartner.find().select('-bankDetails -profileImage -drivingLicence'),
    Order.find({ status: active }).populate('restaurant', 'name pickupLocation').select('-pickupOtp'),
    User.find({ role: 'delivery' }).select('partnerApproved isActive'),
  ]);
  const byId = new Map(users.map(user => [user.id, user]));
  const history = await Order.find({ status: 'Delivered' }).select('deliveryPartner completedAt updatedAt status payout travelledMeters');
  const riders = await Promise.all(partners.map(async p => {
    const account = byId.get(String(p.user));
    const partner = p.toObject();
    if (p.status === 'Offline' || !require('../services/dispatch').recentPosition(p)) {
      delete partner.geo;
      delete partner.location;
    }
    return { ...partner, approved: Boolean(account?.partnerApproved && account?.isActive),
      stats: await stats(p, history.filter(o => String(o.deliveryPartner?.partnerId) === p.id)) };
  }));
  const { destinationPoint } = require('../models/GeoPoint');
  const names = new Map(riders.map(r => [String(r._id), r.name]));
  const recent = await require('../models/Breadcrumb').find({ at: { $gt: new Date(Date.now() - 900000) } })
    .select('rider phase at speedKmh accuracy').sort({ at: -1 }).limit(15).lean();
  const pings = recent.map(({ rider, phase, at, speedKmh, accuracy }) =>
    ({ label: names.get(String(rider)) || 'Rider', phase, at, speedKmh, accuracy }));
  res.json({ config, riders, pings, cache: require('../services/telemetry').cacheStats(),
    sockets: require('../services/realtime').connectionCount(), orders: orders.map(o => ({ ...o.toObject(), needsConfirmation: !destinationPoint(o) })) });
}));
router.put('/dispatch', handler(async (req, res) => {
  const { radiusKm, countdown, payout } = req.body;
  check([radiusKm,countdown,payout].every(Number.isFinite) && Number.isInteger(countdown), 'Enter valid dispatch settings.');
  const config = await Settings.findByIdAndUpdate('dispatch', { radiusKm, countdown, payout }, { returnDocument: 'after', upsert: true, runValidators: true });
  res.json({ config });
}));
router.get('/orders/:id/nearby', validateObjectId, handler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  check(order, 'Order missing.', 404);
  res.json({ riders: await nearbyRiders(order, await settings()) });
}));
router.post('/orders/:id/resolve', validateObjectId, handler(async (req, res) => {
  const resolution = String(req.body.resolution || '').trim();
  check(resolution && resolution.length <= 500, 'Enter a resolution.');
  const order = await Order.findOneAndUpdate({ _id: req.params.id, issues: { $elemMatch: { resolvedAt: null } } },
    { $set: { 'issues.$[open].resolution': resolution, 'issues.$[open].resolvedAt': new Date() } },
    { returnDocument: 'after', arrayFilters: [{ 'open.resolvedAt': null }] });
  check(order, 'No open issues.', 409);
  changed(order);
  res.json({ order });
}));
router.post('/delivery-partners/:id/adjust', validateObjectId, handler(async (req, res) => {
  const { amount, reason } = req.body;
  check(Number.isSafeInteger(amount) && amount && Math.abs(amount) <= 100000 && typeof reason === 'string' &&
    reason.trim() && reason.length <= 180, 'Enter a whole rupee adjustment and reason.');
  const rider = await DeliveryPartner.findOneAndUpdate({ _id: req.params.id, earnings: { $gte: -amount } },
    { $inc: { earnings: amount }, $push: { adjustments: { amount, reason, at: new Date(), admin: req.user._id } } }, { returnDocument: 'after' });
  check(rider, 'Invalid rider or negative balance.', 409);
  refreshRider(rider.id);
  res.json({ earnings: rider.earnings });
}));

function csvCell(value) {
  let str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
  return '"' + str.replace(/"/g, '""') + '"';
}

router.get('/orders/export/excel', async (_req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(5000).lean();
    const headers = [
      'Order #', 'Date', 'Customer', 'Phone', 'Address', 'Items',
      'Subtotal', 'Discount', 'Tax', 'Delivery', 'Total',
      'Payment Method', 'Payment Status', 'Order Status', 'Rider',
    ];
    const lines = [headers.map(csvCell).join(',')];
    for (const o of orders) {
      lines.push([
        o.orderNumber,
        new Date(o.createdAt).toLocaleString(),
        o.customerInfo?.name || '',
        o.customerInfo?.phone || '',
        `${o.customerInfo?.address || ''}, ${o.customerInfo?.city || ''}`,
        (o.items || []).map((i) => `${i.quantity}x ${i.name}`).join('; '),
        o.subtotal,
        o.discount || 0,
        o.tax,
        o.deliveryFee,
        o.total,
        o.paymentMethod,
        o.paymentStatus || 'Paid',
        o.status,
        o.deliveryPartner?.name || 'Unassigned',
      ].map(csvCell).join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="chefnavi-orders.csv"');
    res.send('\uFEFF' + lines.join('\r\n'));
  } catch (err) {
    res.status(500).json({ message: 'Order export failed.', error: err.message });
  }
});

// 5. Order Export: PDF (.pdf)
router.get('/orders/export/pdf', async (_req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="chefnavi-orders-report.pdf"');
    doc.pipe(res);

    doc.fontSize(20).fillColor('#E85D2A').text('CHEFNAVI Gourmet Kitchen', { align: 'left' });
    doc.fontSize(12).fillColor('#333333').text('Order & Revenue Report');
    doc
      .fontSize(9)
      .fillColor('#666666')
      .text(`Generated: ${new Date().toLocaleString()} | Total Orders: ${orders.length}`);
    doc.moveDown(1);

    const totalRev = orders
      .filter((o) => o.status !== 'Cancelled' && o.paymentStatus === 'Paid')
      .reduce((s, o) => s + (o.total || 0), 0);
    doc.fontSize(11).fillColor('#111111').text(`Net Revenue: INR ${totalRev}`);
    doc.moveDown(0.8);

    orders.forEach((o, idx) => {
      if (doc.y > 730) doc.addPage();
      doc
        .fontSize(10)
        .fillColor('#16161A')
        .text(
          `${idx + 1}. #${o.orderNumber}  |  ${o.status}  |  INR ${o.total} (${o.paymentMethod} - ${o.paymentStatus || 'Paid'})`
        );
      doc
        .fontSize(8.5)
        .fillColor('#555555')
        .text(
          `   Customer: ${o.customerInfo?.name || ''} (${o.customerInfo?.phone || ''}) | Rider: ${o.deliveryPartner?.name || 'Unassigned'}`
        );
      doc
        .fontSize(8.5)
        .fillColor('#555555')
        .text(`   Items: ${o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}`);
      doc.moveDown(0.45);
    });

    doc.end();
  } catch (err) {
    res.status(500).json({ message: 'PDF export failed.', error: err.message });
  }
});

// 6. Payments Details
router.get('/payments', async (_req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    const summary = {
      totalPaid: 0,
      totalPending: 0,
      totalRefunded: 0,
      refundReview: 0,
      byMethod: { UPI: 0, Card: 0, COD: 0 },
    };

    const payments = orders.map((o) => {
      const pStatus = o.paymentStatus || (o.paymentMethod === 'COD' ? 'Pending' : 'Paid');
      if (pStatus === 'Paid') summary.totalPaid += o.total;
      else if (pStatus === 'Refund Pending' || pStatus === 'Refund Failed') summary.refundReview += o.total;
      else if (pStatus === 'Pending' && o.status !== 'Cancelled') summary.totalPending += o.total;
      else if (pStatus === 'Refunded') summary.totalRefunded += o.total;
      if (pStatus === 'Paid' && summary.byMethod[o.paymentMethod] !== undefined) {
        summary.byMethod[o.paymentMethod] += o.total;
      }
      return {
        _id: o._id,
        orderNumber: o.orderNumber,
        customerName: o.customerInfo?.name || 'Guest',
        amount: o.total,
        tax: o.tax,
        discount: o.discount || 0,
        method: o.paymentMethod,
        paymentStatus: pStatus,
        orderStatus: o.status,
        createdAt: o.createdAt,
      };
    });

    res.json({ payments, summary });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load payments.', error: err.message });
  }
});

// 7. Customer Management
router.get('/customers', async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const page = Math.max(1, Number(req.query.page) || 1);
    const [users, agg] = await Promise.all([
      User.find({ role: 'customer' }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.aggregate([
        { $match: { user: { $ne: null } } },
        {
          $group: {
            _id: '$user',
            count: { $sum: 1 },
            spent: { $sum: { $cond: [{ $ne: ['$status', 'Cancelled'] }, { $ifNull: ['$total', 0] }, 0] } },
          },
        },
      ]),
    ]);

    const orderStats = new Map(agg.map((row) => [String(row._id), { count: row.count, spent: row.spent }]));

    const { maskEmail, maskPhone } = require('../services/crypto');
    const revealPii = req.query.reveal === '1';
    if (revealPii) {
      require('../models/AuditEvent').record({
        actor: req.user._id,
        role: req.user.role,
        method: 'GET',
        route: '/api/admin/customers?reveal=1',
        resource: 'customers_pii',
        status: 200,
      });
    }

    const customers = users.map((u) => {
      const stat = orderStats.get(String(u._id)) || { count: 0, spent: 0 };
      const safe = u.toSafeJSON();
      return {
        ...safe,
        email: revealPii ? safe.email : maskEmail(safe.email),
        phone: revealPii ? safe.phone : maskPhone(safe.phone),
        piiMasked: !revealPii,
        ordersCount: stat.count,
        totalSpent: stat.spent,
      };
    });

    res.json({ customers, page, limit });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load customers.', error: err.message });
  }
});

router.patch('/customers/:id', validateObjectId, async (req, res) => {
  try {
    if (typeof req.body.isActive !== 'boolean') return res.status(400).json({ message: 'Choose an account status.' });
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'customer' },
      { isActive: req.body.isActive },
      { returnDocument: 'after' }
    );
    if (!user) return res.status(404).json({ message: 'Customer not found.' });
    if (!user.isActive) {
      await require('../models/Session').deleteMany({ user: user.id });
      require('../services/realtime').disconnect('user:' + user.id);
    }
    res.json({ customer: user.toSafeJSON() });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update customer.', error: err.message });
  }
});

// Helper for simple CRUD resources with explicit field whitelisting
function pickFields(body, allowedFields) {
  return Object.fromEntries(allowedFields.filter((k) => Object.hasOwn(body, k)).map((k) => [k, body[k]]));
}

function registerCrud(pathName, Model, sortObj = { createdAt: -1 }, allowedFields = []) {
  const view = Model === Restaurant ? restaurantView : item => item;
  const fields = body => ({
    ...pickFields(body, allowedFields),
    ...(Model === Restaurant ? pickupChanges(body) : {}),
  });
  router.get(pathName, async (_req, res) => {
    try {
      const items = await Model.find().sort(sortObj);
      res.json({ items: items.map(view) });
    } catch (err) {
      res.status(500).json({ message: `Failed to fetch ${pathName}.`, error: err.message });
    }
  });

  router.post(pathName, async (req, res) => {
    try {
      const item = await Model.create(fields(req.body));
      res.status(201).json({ item: view(item) });
    } catch (err) {
      if (err.status === 400) return res.status(400).json({ message: err.message });
      res.status(400).json({ message: `Failed to create ${pathName}.`, error: err.message });
    }
  });

  router.put(`${pathName}/:id`, validateObjectId, async (req, res) => {
    try {
      const update = fields(req.body);
      const item = await Model.findByIdAndUpdate(req.params.id, update, {
        returnDocument: 'after',
        runValidators: true,
      });
      if (!item) return res.status(404).json({ message: 'Record not found.' });
      if (Model === Restaurant && update.geo) await fillMissingPickups(item);
      res.json({ item: view(item) });
    } catch (err) {
      if (err.status === 400) return res.status(400).json({ message: err.message });
      res.status(400).json({ message: `Failed to update ${pathName}.`, error: err.message });
    }
  });

  router.delete(`${pathName}/:id`, validateObjectId, async (req, res) => {
    try {
      const item = await Model.findByIdAndDelete(req.params.id);
      if (!item) return res.status(404).json({ message: 'Record not found.' });
      res.json({ message: 'Deleted successfully.' });
    } catch (err) {
      res.status(500).json({ message: `Failed to delete ${pathName}.`, error: err.message });
    }
  });
}

registerCrud('/restaurants', Restaurant, { createdAt: -1 }, [
  'name', 'branchCode', 'address', 'city', 'pinCode', 'phone', 'openHours', 'cuisineType',
  'isOpen', 'isApproved', 'applicationStatus', 'image', 'logoUrl', 'coverImage', 'fssaiNumber',
]);
registerCrud('/categories', Category, { sortOrder: 1, name: 1 }, [
  'name', 'slug', 'icon', 'description', 'sortOrder', 'isActive',
]);
registerCrud('/delivery-partners', DeliveryPartner, { createdAt: -1 }, [
  'name', 'phone', 'vehicleType', 'vehicleNumber', 'zone', 'status',
  'drivingLicence', 'bankDetails', 'profileImage',
]);
registerCrud('/coupons', Coupon, { createdAt: -1 }, [
  'code', 'description', 'discountPercent', 'minOrderAmount', 'maxDiscount', 'isActive', 'expiresAt',
]);

router.get('/pending-partners', async (_req, res) => {
  try {
    const users = await User.find({
      role: { $in: ['delivery', 'restaurant'] },
      partnerApproved: false, isActive: true,
    })
      .select('name email phone role createdAt deliveryPartnerId restaurantId')
      .populate('deliveryPartnerId', 'drivingLicence profileImage vehicleType vehicleNumber')
      .populate('restaurantId', 'name branchCode address city pinCode fssaiNumber applicationStatus rejectionReason')
      .sort({ createdAt: -1 });
    const pendingPartners = users.filter(
      (u) => u.role !== 'restaurant' || u.restaurantId?.applicationStatus !== 'rejected'
    );
    res.json({ pendingPartners });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load pending partners.', error: err.message });
  }
});

router.patch('/partners/:userId/approve', async (req, res) => {
  try {
    const user = await User.findOneAndUpdate(
      { _id: req.params.userId, isActive: true, partnerApproved: false, role: { $in: ['delivery', 'restaurant'] } },
      { partnerApproved: true },
      { returnDocument: 'after' }
    );
    if (!user) return res.status(404).json({ message: 'Partner user not found.' });
    if (user.restaurantId) {
      await Restaurant.updateOne(
        { _id: user.restaurantId },
        {
          $set: { isApproved: true, applicationStatus: 'approved', rejectionReason: '' },
          $push: { approvalHistory: { status: 'approved', reason: '', actedBy: req.user._id, actedAt: new Date() } },
        }
      );
    }
    res.json({ user: user.toSafeJSON() });
  } catch (err) {
    res.status(400).json({ message: 'Failed to approve partner.', error: err.message });
  }
});

router.delete('/partners/:userId/reject', async (req, res) => {
  try {
    const existing = await User.findOne({ _id: req.params.userId, partnerApproved: false, role: { $in: ['delivery', 'restaurant'] } });
    if (!existing) return res.status(404).json({ message: 'Partner user not found.' });
    if (existing.role === 'restaurant') {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
      if (reason.length < 5) {
        return res.status(400).json({ message: 'Provide a meaningful rejection reason (at least 5 characters).' });
      }
      if (existing.restaurantId) {
        await Restaurant.updateOne(
          { _id: existing.restaurantId },
          {
            $set: {
              isApproved: false,
              applicationStatus: 'rejected',
              rejectionReason: reason,
              rejectedAt: new Date(),
              rejectedBy: req.user._id,
            },
            $push: { approvalHistory: { status: 'rejected', reason, actedBy: req.user._id, actedAt: new Date() } },
          }
        );
      }
      return res.json({ message: 'Restaurant application rejected with reason.', rejectionReason: reason });
    }
    await User.updateOne({ _id: existing._id }, { isActive: false });
    res.json({ message: 'Registration rejected and archived.' });
  } catch (err) {
    res.status(400).json({ message: 'Failed to reject partner.', error: err.message });
  }
});

module.exports = router;
