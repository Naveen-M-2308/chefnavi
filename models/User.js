const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: '' },
    googleId: { type: String, default: null },
    avatar: { type: String, default: '' },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    role: { type: String, enum: ['customer', 'admin', 'restaurant', 'delivery'], default: 'customer' },
    partnerApproved: { type: Boolean, default: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    deliveryPartnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryPartner', default: null },
    phone: { type: String, default: '' },
    normalizedPhone: { type: String, default: undefined },
    address: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index(
  { normalizedPhone: 1, role: 1 },
  {
    unique: true,
    partialFilterExpression: { role: 'restaurant', normalizedPhone: { $type: 'string', $gt: '' } },
  }
);

userSchema.methods.comparePassword = function (plainPassword) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    avatar: this.avatar,
    gender: this.gender || 'male',
    role: this.role,
    restaurantId: this.restaurantId,
    deliveryPartnerId: this.deliveryPartnerId,
    phone: this.phone,
    address: this.address,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
