const mongoose = require('mongoose');
const { pointSchema } = require('./GeoPoint');

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    label: { type: String, enum: ['Home', 'Work', 'Other'], default: 'Home' },
    street: { type: String, required: true, trim: true },
    city: { type: String, default: '', trim: true },
    pincode: { type: String, default: '', trim: true },
    deliveryLocation: pointSchema({
      houseNumber: String, floorNumber: String, street: String, area: String, city: String,
      districtState: String, district: String, village: String, state: String, taluk: String, postalCode: String, landmark: String, deliveryInstructions: String,
    }),
    phone: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Address', addressSchema);
