require('dotenv').config();
const dns = require('dns');
const mongoose = require('mongoose');
const User = require('../models/User');
const Restaurant = require('../models/Restaurant');
const DeliveryPartner = require('../models/DeliveryPartner');
const { hashPassword, isBcryptHash, normalizeEmail, maskEmail } = require('../services/crypto');

const ACCOUNTS = [
  {
    name: 'ChefNavi Admin',
    email: 'naveenamar23@gmail.com',
    role: 'admin',
    envKey: 'SEED_ADMIN_PASSWORD',
  },
  {
    name: 'ChefNavi Restaurant Partner',
    email: 'naveenkid2009@gmail.com',
    role: 'restaurant',
    envKey: 'SEED_RESTAURANT_PASSWORD',
    phone: '+919000000001',
  },
  {
    name: 'ChefNavi Delivery Partner',
    email: 'sarathi6730@gmail.com',
    role: 'delivery',
    envKey: 'SEED_DELIVERY_PASSWORD',
    phone: '+919000000002',
  },
];

function validateSeedPassword(raw, envKey) {
  if (typeof raw !== 'string' || raw.length < 8 || Buffer.byteLength(raw, 'utf8') > 72) {
    throw new Error(`${envKey} must be 8 to 72 UTF-8 bytes.`);
  }
  if (isBcryptHash(raw)) {
    throw new Error(`${envKey} must be a plain secret, not a pre-hashed digest.`);
  }
}

async function seedSecureAccounts({
  apply = false,
  confirmProduction = false,
  uri = process.env.MONGODB_URI || process.env.MONGO_URI,
  env = process.env,
} = {}) {
  for (const acc of ACCOUNTS) {
    validateSeedPassword(env[acc.envKey], acc.envKey);
  }

  const ownConn = mongoose.connection.readyState !== 1;
  if (ownConn) {
    if (!uri) throw new Error('MONGODB_URI or MONGO_URI is required.');
    if (uri.startsWith('mongodb+srv://')) dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  }

  try {
    const dbName = mongoose.connection.db.databaseName;
    const isProdDb = /prod/i.test(dbName) || env.NODE_ENV === 'production';
    if (apply && isProdDb && !confirmProduction) {
      throw new Error(`Refusing to write to ${dbName} without explicit --confirm-production approval.`);
    }

    const results = [];
    for (const acc of ACCOUNTS) {
      const email = normalizeEmail(acc.email);
      const existing = await User.findByEmail(email).select('+passwordHash');

      if (existing) {
        if (existing.role !== acc.role) {
          results.push({
            email: maskEmail(email),
            role: acc.role,
            action: 'role-conflict',
            existingRole: existing.role,
          });
          continue;
        }
        results.push({
          email: maskEmail(email),
          role: acc.role,
          action: 'exists-preserved',
          hasValidHash: isBcryptHash(existing.passwordHash),
        });
        continue;
      }

      if (!apply) {
        results.push({
          email: maskEmail(email),
          role: acc.role,
          action: 'dry-run-would-create',
        });
        continue;
      }

      const passwordHash = await hashPassword(env[acc.envKey]);
      let restaurantId = null;
      let deliveryPartnerId = null;

      if (acc.role === 'restaurant') {
        const rest = await Restaurant.create({
          name: 'ChefNavi Partner Kitchen',
          branchCode: `CN-SEED-${Date.now().toString(36).slice(-4).toUpperCase()}`,
          address: 'Coimbatore, Tamil Nadu',
          city: 'Coimbatore',
          pinCode: '641001',
          phone: acc.phone,
          isApproved: true,
          applicationStatus: 'approved',
        });
        restaurantId = rest._id;
      } else if (acc.role === 'delivery') {
        const partner = await DeliveryPartner.create({
          name: acc.name,
          phone: acc.phone,
          vehicleType: 'Bike',
          vehicleNumber: 'TN00SEED01',
          drivingLicence: 'SEED-PENDING-UPDATE',
          status: 'Offline',
        });
        deliveryPartnerId = partner._id;
      }

      const user = await User.create({
        name: acc.name,
        email,
        passwordHash,
        role: acc.role,
        phone: acc.phone || '',
        ...(acc.role === 'restaurant' ? { normalizedPhone: acc.phone } : {}),
        partnerApproved: true,
        mustRotatePassword: true,
        restaurantId,
        deliveryPartnerId,
        isActive: true,
      });

      if (restaurantId) await Restaurant.updateOne({ _id: restaurantId }, { $set: { owner: user._id } });
      if (deliveryPartnerId) await DeliveryPartner.updateOne({ _id: deliveryPartnerId }, { $set: { user: user._id } });

      results.push({
        email: maskEmail(email),
        role: acc.role,
        action: 'created',
        mustRotatePassword: true,
      });
    }

    return { dbName, mode: apply ? 'apply' : 'dry-run', results };
  } finally {
    if (ownConn) await mongoose.disconnect();
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const confirmProduction = args.includes('--confirm-production');
  seedSecureAccounts({ apply, confirmProduction })
    .then(res => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error('Seed error:', err.message);
      process.exit(1);
    });
}

module.exports = { seedSecureAccounts, ACCOUNTS };
