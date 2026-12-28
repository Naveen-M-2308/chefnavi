const mongoose = require('mongoose');
const { pointSchema } = require('./GeoPoint');

const deliveryPartnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    vehicleType: { type: String, enum: ['Bike', 'Scooter', 'EV', 'Cycle'], default: 'EV' },
    vehicleNumber: { type: String, default: '' },
    zone: { type: String, default: '' },
    drivingLicence: { type: String, trim: true, maxlength: 40 },
    geo: pointSchema(),
    locationSource: { type: String, enum: ['gps', 'manual'] },
    lastFix: Date,
    heading: Number,
    speedKmh: Number,
    adjustments: [{ amount: Number, reason: String, admin: mongoose.Schema.Types.ObjectId, at: Date }],
    address: { type: String, default: '' },
    location: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    status: {
      type: String,
      enum: ['Available', 'On Delivery', 'Offline'],
      default: 'Offline',
    },
    completedDeliveries: { type: Number, default: 0 },
    earnings: { type: Number, default: 0 },
    profileImage: { type: String, default: '' },
    bankDetails: {
      accountHolder: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifscCode: { type: String, default: '' },
      bankName: { type: String, default: '' },
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

deliveryPartnerSchema.index({ geo: '2dsphere', status: 1 });
module.exports = mongoose.model('DeliveryPartner', deliveryPartnerSchema);
