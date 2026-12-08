const mongoose = require('mongoose');

const deliveryPartnerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    vehicleType: { type: String, enum: ['Bike', 'Scooter', 'EV', 'Cycle'], default: 'EV' },
    vehicleNumber: { type: String, default: '' },
    zone: { type: String, default: 'Indiranagar' },
    status: {
      type: String,
      enum: ['Available', 'On Delivery', 'Offline'],
      default: 'Available',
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

module.exports = mongoose.model('DeliveryPartner', deliveryPartnerSchema);
