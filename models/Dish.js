const mongoose = require('mongoose');

const dishSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    rating: { type: Number, default: 4.7, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    prepTime: { type: String, default: '20-25 min' },
    calories: { type: Number, default: 450 },
    isVeg: { type: Boolean, default: false },
    isSpicy: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    image: { type: String, required: true },
    imagePublicId: { type: String, default: '' },
    tags: [{ type: String }],
    inStock: { type: Boolean, default: true },
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
  },
  { timestamps: true }
);

dishSchema.index({ name: 'text', description: 'text', tags: 'text' });

module.exports = mongoose.model('Dish', dishSchema);
