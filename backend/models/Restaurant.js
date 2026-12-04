const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    branchCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, default: 'Bengaluru', trim: true },
    phone: { type: String, required: true, trim: true },
    openHours: { type: String, default: '10:00 AM – 11:30 PM' },
    cuisineType: { type: String, default: 'Multi-Cuisine Gourmet' },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    isOpen: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Restaurant', restaurantSchema);
