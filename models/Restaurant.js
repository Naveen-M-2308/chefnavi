const mongoose = require('mongoose');
const { pointSchema, point } = require('./GeoPoint');

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    branchCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: { type: String, required: true, trim: true },
    pickupLocation: {
      lat: { type: Number, min: -90, max: 90, default: null },
      lng: { type: Number, min: -180, max: 180, default: null },
      formattedAddress: { type: String, trim: true, maxlength: 500 },
    },
    geo: pointSchema(),
    city: { type: String, default: '', trim: true },
    pinCode: { type: String, default: '', trim: true },
    phone: { type: String, required: true, trim: true },
    openHours: { type: String, default: '10:00 AM – 11:30 PM' },
    cuisineType: { type: String, default: 'Multi-Cuisine Gourmet' },
    fssaiNumber: { type: String, default: '', trim: true },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    isOpen: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: true },
    applicationStatus: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'approved' },
    rejectionReason: { type: String, default: '', trim: true },
    rejectedAt: { type: Date, default: null },
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvalHistory: [
      {
        status: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended', 'resubmitted'] },
        reason: { type: String, default: '' },
        actedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        actedAt: { type: Date, default: Date.now },
      },
    ],
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    logoUrl: { type: String, default: '' },
    logoPublicId: { type: String, default: '' },
    coverImage: { type: String, default: '' },
    coverPublicId: { type: String, default: '' },
    image: {
      type: String,
      default: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    },
  },
  { timestamps: true }
);

restaurantSchema.pre('validate', function () {
  if (this.isModified('pickupLocation')) this.geo = point(this.pickupLocation) || undefined;
});
restaurantSchema.index({ geo: '2dsphere' });
module.exports = mongoose.model('Restaurant', restaurantSchema);
