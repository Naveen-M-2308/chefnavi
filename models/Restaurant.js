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
    fssaiNumber: { type: String, default: '', trim: true },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    isOpen: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    image: {
      type: String,
      default: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Restaurant', restaurantSchema);
