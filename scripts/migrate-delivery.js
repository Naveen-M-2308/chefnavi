// Dry run by default. Only update missing fields on unchanged records.
require('dotenv').config();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Partner = require('../models/DeliveryPartner');
const Restaurant = require('../models/Restaurant');
const { point, latLng } = require('../models/GeoPoint');
const { recoverAddress } = require('../services/geocoding');
const { active } = require('../services/delivery');

const DEMO_RESTAURANT_COORDS = {
  'CN-IND-01': { lat: 11.0085, lng: 76.951 },
  'CN-KOR-02': { lat: 11.0183, lng: 76.9685 },
};

async function migrate(write = false) {
  const stats = { write, reviewed: 0, demoRestaurants: 0, savedPins: 0, geocoded: 0, needCustomer: 0, needRestaurant: 0, updated: 0, unresolvedAssignments: 0 };
  for await (const shop of Restaurant.find({ geo: null }).cursor()) {
    const geo = point(shop.pickupLocation);
    if (geo) {
      if (write) await Restaurant.updateOne({ _id: shop.id, geo: null }, { geo });
    } else if (DEMO_RESTAURANT_COORDS[shop.branchCode] && shop.pickupLocation?.lat == null && shop.pickupLocation?.lng == null) {
      const coords = DEMO_RESTAURANT_COORDS[shop.branchCode];
      stats.demoRestaurants++;
      if (write) {
        await Restaurant.updateOne(
          { _id: shop.id, geo: null, 'pickupLocation.lat': null, 'pickupLocation.lng': null },
          { $set: { pickupLocation: coords, geo: { type: 'Point', coordinates: [coords.lng, coords.lat] } } }
        );
      }
    }
  }
  for await (const order of Order.find({ status: active }).populate('restaurant', 'geo pickupLocation').cursor()) {
    stats.reviewed++;
    const set = {};
    if (!point(order.pickupLocation)) {
      const pickup = point(order.restaurant?.geo) || point(order.restaurant?.pickupLocation);
      if (pickup) set.pickupLocation = pickup;
      else stats.needRestaurant++;
    }
    if (!point(order.deliveryLocation)) {
      const geo = point(order.customerLocation);
      if (geo) {
        set.deliveryLocation = { ...geo, formattedAddress: order.customerInfo.address, city: order.customerInfo.city, source: 'legacy-pin' };
        stats.savedPins++;
      } else {
        const result = process.env.PHOTON_URL && await recoverAddress(order.customerInfo).catch(() => null);
        if (result) {
          set.deliveryLocation = result;
          set.customerLocation = latLng(result);
          stats.geocoded++;
        } else {
          stats.needCustomer++;
          if (!order.locationRequestedAt) set.locationRequestedAt = new Date();
        }
      }
    }
    if (!order.deliveryPartner?.partnerId && order.deliveryPartner?.name && order.deliveryPartner.phone) {
      const matches = await Partner.find({ name: order.deliveryPartner.name, phone: order.deliveryPartner.phone }).limit(2);
      if (matches.length === 1) set['deliveryPartner.partnerId'] = matches[0]._id;
      else stats.unresolvedAssignments++;
    }
    if (write && Object.keys(set).length) {
      const result = await Order.updateOne({ _id: order._id, updatedAt: order.updatedAt, status: order.status }, { $set: set }, { runValidators: true });
      stats.updated += result.modifiedCount;
    }
  }
  return stats;
}
if (require.main === module) {
  mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chefnavi', { autoIndex: false, autoCreate: false })
    .then(() => migrate(process.argv.includes('--apply'))).then(console.log)
    .catch(err => { console.error('Migration stopped', err.name); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}
module.exports = migrate;
