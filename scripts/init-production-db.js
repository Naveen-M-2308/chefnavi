// Idempotent production database initialization (dry-run by default; pass --apply to write).
// Never creates demo restaurants, fake coordinates, or hardcoded passwords.
const dns = require('dns');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const Dish = require('../models/Dish');
const Category = require('../models/Category');
const Order = require('../models/Order');
const DeliveryPartner = require('../models/DeliveryPartner');
const Coupon = require('../models/Coupon');
const Cart = require('../models/Cart');
const Address = require('../models/Address');
const Review = require('../models/Review');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const CheckoutAttempt = require('../models/CheckoutAttempt');
const OTPVerification = require('../models/OTPVerification');
const AuditEvent = require('../models/AuditEvent');
const { Offer, Settings } = require('../models/Dispatch');

const MODELS = [
  User, Restaurant, Dish, Category, Order, DeliveryPartner, Coupon,
  Cart, Address, Review, Payment, Session, CheckoutAttempt,
  OTPVerification, AuditEvent, Offer, Settings,
];

async function initProductionDb({ write = false, expectedDb = 'chefnavi_production' } = {}) {
  const dbName = mongoose.connection.db.databaseName;
  if (expectedDb && dbName !== expectedDb) {
    throw new Error(`ABORT: Expected database "${expectedDb}", connected to "${dbName}".`);
  }

  const existingCols = new Set(
    (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name)
  );
  const existingSettings = existingCols.has('dispatchsettings')
    ? await Settings.findById('dispatch').lean()
    : null;
  const adminCount = existingCols.has('users')
    ? await User.countDocuments({ role: 'admin' })
    : 0;

  const summary = {
    write,
    database: dbName,
    modelsCount: MODELS.length,
    collectionsToEnsure: MODELS.map((m) => m.collection.collectionName),
    indexesPrepared: MODELS.reduce((sum, m) => sum + m.schema.indexes().length, 0),
    dispatchSettingsMissing: !existingSettings,
    existingAdminCount: adminCount,
    adminBootstrapRequested: Boolean(process.env.ADMIN_BOOTSTRAP_EMAIL && process.env.ADMIN_BOOTSTRAP_PASSWORD),
    adminCreated: false,
  };

  if (!write) return summary;

  await Promise.all(MODELS.map((m) => m.createCollection().catch(() => {})));
  await Promise.all(MODELS.map((m) => m.syncIndexes()));

  await Settings.updateOne(
    { _id: 'dispatch' },
    { $setOnInsert: { _id: 'dispatch', radiusKm: 30, countdown: 30, payout: 60 } },
    { upsert: true }
  );

  if (adminCount === 0 && process.env.ADMIN_BOOTSTRAP_EMAIL && process.env.ADMIN_BOOTSTRAP_PASSWORD) {
    const email = String(process.env.ADMIN_BOOTSTRAP_EMAIL).toLowerCase().trim();
    const password = String(process.env.ADMIN_BOOTSTRAP_PASSWORD);
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Invalid ADMIN_BOOTSTRAP_EMAIL.');
    if (password.length < 12 || Buffer.byteLength(password) > 72) {
      throw new Error('ADMIN_BOOTSTRAP_PASSWORD must be 12 to 72 bytes.');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      name: (process.env.ADMIN_BOOTSTRAP_NAME || 'CHEFNAVI Admin').trim(),
      email,
      passwordHash,
      role: 'admin',
      isActive: true,
    });
    summary.adminCreated = true;
  }

  return summary;
}

if (require.main === module) {
  const uri = process.env.MONGO_URI || process.env.PROD_FRESH_MONGO_URI;
  if (!uri) {
    console.error('Set MONGO_URI or PROD_FRESH_MONGO_URI before running.');
    process.exit(1);
  }
  if (uri.startsWith('mongodb+srv://')) dns.setServers(['8.8.8.8', '1.1.1.1']);
  const write = process.argv.includes('--apply');
  mongoose
    .connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10000 })
    .then(() => initProductionDb({ write }))
    .then((res) => console.log(JSON.stringify(res, null, 2)))
    .catch((err) => {
      console.error('Initialization aborted:', err.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { initProductionDb, MODELS };
