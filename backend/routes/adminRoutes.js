const express = require('express');
const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateObjectId, escapeRegex } = require('../middleware/security');
const Dish = require('../models/Dish');
const Order = require('../models/Order');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Category = require('../models/Category');
const DeliveryPartner = require('../models/DeliveryPartner');
const Coupon = require('../models/Coupon');

const router = express.Router();

router.use(requireAuth, requireAdmin);

// 1. Dashboard Overview
router.get('/dashboard', async (_req, res) => {
  try {
    const [orders, dishesCount, customersCount, restaurantsCount, categoriesCount, ridersCount] =
      await Promise.all([
        Order.find().sort({ createdAt: -1 }),
        Dish.countDocuments(),
        User.countDocuments({ role: 'customer' }),
        Restaurant.countDocuments(),
        Category.countDocuments(),
        DeliveryPartner.countDocuments(),
      ]);

    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    const statusCounts = {
      Placed: 0,
      Preparing: 0,
      'Out for Delivery': 0,
      Delivered: 0,
      Cancelled: 0,
    };
    const paymentBreakdown = { UPI: 0, Card: 0, COD: 0 };

    for (const o of orders) {
      if (statusCounts[o.status] !== undefined) statusCounts[o.status] += 1;
      if (o.status !== 'Cancelled' && paymentBreakdown[o.paymentMethod] !== undefined) {
        paymentBreakdown[o.paymentMethod] += o.total || 0;
      }
    }

    res.json({
      stats: {
        totalRevenue,
        totalOrders: orders.length,
        customersCount,
        dishesCount,
        restaurantsCount,
        categoriesCount,
        ridersCount,
      },
      statusCounts,
      paymentBreakdown,
      recentOrders: orders.slice(0, 6),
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
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch orders.', error: err.message });
  }
});

router.patch('/orders/:id', validateObjectId, async (req, res) => {
  try {
    const { status, paymentStatus, deliveryPartner } = req.body;
    const update = {};
    if (status) update.status = status;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    if (deliveryPartner !== undefined) update.deliveryPartner = deliveryPartner;

    const order = await Order.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json({ order });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update order.', error: err.message });
  }
});

// 4. Order Export: Excel (.xlsx)
router.get('/orders/export/excel', async (_req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    const rows = orders.map((o) => ({
      'Order #': o.orderNumber,
      Date: new Date(o.createdAt).toLocaleString(),
      Customer: o.customerInfo?.name || '',
      Phone: o.customerInfo?.phone || '',
      Address: `${o.customerInfo?.address || ''}, ${o.customerInfo?.city || ''}`,
      Items: o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
      Subtotal: o.subtotal,
      Discount: o.discount || 0,
      Tax: o.tax,
      Delivery: o.deliveryFee,
      Total: o.total,
      'Payment Method': o.paymentMethod,
      'Payment Status': o.paymentStatus || 'Paid',
      'Order Status': o.status,
      Rider: o.deliveryPartner?.name || 'Unassigned',
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'CHEFNAVI Orders');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="chefnavi-orders.xlsx"');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ message: 'Excel export failed.', error: err.message });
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
      .filter((o) => o.status !== 'Cancelled')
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
      byMethod: { UPI: 0, Card: 0, COD: 0 },
    };

    const payments = orders.map((o) => {
      const pStatus = o.paymentStatus || (o.paymentMethod === 'COD' ? 'Pending' : 'Paid');
      if (pStatus === 'Paid') summary.totalPaid += o.total;
      else if (pStatus === 'Pending') summary.totalPending += o.total;
      else if (pStatus === 'Refunded') summary.totalRefunded += o.total;
      if (summary.byMethod[o.paymentMethod] !== undefined) {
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
router.get('/customers', async (_req, res) => {
  try {
    const [users, orders] = await Promise.all([
      User.find({ role: 'customer' }).sort({ createdAt: -1 }),
      Order.find(),
    ]);

    const orderStats = new Map();
    for (const o of orders) {
      if (!o.user) continue;
      const key = String(o.user);
      const curr = orderStats.get(key) || { count: 0, spent: 0 };
      curr.count += 1;
      if (o.status !== 'Cancelled') curr.spent += o.total || 0;
      orderStats.set(key, curr);
    }

    const customers = users.map((u) => {
      const stat = orderStats.get(String(u._id)) || { count: 0, spent: 0 };
      return {
        ...u.toSafeJSON(),
        ordersCount: stat.count,
        totalSpent: stat.spent,
      };
    });

    res.json({ customers });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load customers.', error: err.message });
  }
});

router.patch('/customers/:id', validateObjectId, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: req.body.isActive },
      { new: true }
    );
    if (!user) return res.status(404).json({ message: 'Customer not found.' });
    res.json({ customer: user.toSafeJSON() });
  } catch (err) {
    res.status(400).json({ message: 'Failed to update customer.', error: err.message });
  }
});

// Helper for simple CRUD resources
function registerCrud(pathName, Model, sortObj = { createdAt: -1 }) {
  router.get(pathName, async (_req, res) => {
    try {
      const items = await Model.find().sort(sortObj);
      res.json({ items });
    } catch (err) {
      res.status(500).json({ message: `Failed to fetch ${pathName}.`, error: err.message });
    }
  });

  router.post(pathName, async (req, res) => {
    try {
      const item = await Model.create(req.body);
      res.status(201).json({ item });
    } catch (err) {
      res.status(400).json({ message: `Failed to create ${pathName}.`, error: err.message });
    }
  });

  router.put(`${pathName}/:id`, validateObjectId, async (req, res) => {
    try {
      const item = await Model.findByIdAndUpdate(req.params.id, req.body, {
        new: true,
        runValidators: true,
      });
      if (!item) return res.status(404).json({ message: 'Record not found.' });
      res.json({ item });
    } catch (err) {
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

registerCrud('/restaurants', Restaurant);
registerCrud('/categories', Category, { sortOrder: 1, name: 1 });
registerCrud('/delivery-partners', DeliveryPartner);
registerCrud('/coupons', Coupon);

module.exports = router;
