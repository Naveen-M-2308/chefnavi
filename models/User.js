const mongoose = require('mongoose');
const {
  encryptField,
  decryptField,
  isEncrypted,
  normalizeEmail,
  normalizePhone,
  blindIndex,
  verifyPassword,
} = require('../services/crypto');

const shouldEncryptPII = () => Boolean(process.env.DATA_ENCRYPTION_KEY || process.env.NODE_ENV === 'test');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true },
    emailHash: { type: String },
    passwordHash: { type: String, default: '', select: false },
    googleId: { type: String, default: null },
    avatar: { type: String, default: '' },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    role: { type: String, enum: ['customer', 'admin', 'restaurant', 'delivery'], default: 'customer' },
    partnerApproved: { type: Boolean, default: true },
    restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Restaurant', default: null },
    deliveryPartnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryPartner', default: null },
    phone: { type: String, default: '' },
    phoneHash: { type: String },
    normalizedPhone: { type: String, default: undefined },
    address: { type: String, default: '' },
    piiEncrypted: { type: Boolean, default: false },
    mustRotatePassword: { type: Boolean, default: false },
    resetTokenHash: { type: String, default: '', select: false },
    resetTokenExpiresAt: { type: Date, default: null, select: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index(
  { emailHash: 1 },
  {
    unique: true,
    partialFilterExpression: { emailHash: { $type: 'string', $gt: '' } },
  }
);

userSchema.index(
  { normalizedPhone: 1, role: 1 },
  {
    unique: true,
    partialFilterExpression: { role: 'restaurant', normalizedPhone: { $type: 'string', $gt: '' } },
  }
);

userSchema.index(
  { phoneHash: 1, role: 1 },
  {
    unique: true,
    partialFilterExpression: { role: 'restaurant', phoneHash: { $type: 'string', $gt: '' } },
  }
);

function decryptUserDoc(doc) {
  if (!doc) return;
  for (const field of ['name', 'email', 'phone', 'address']) {
    if (typeof doc[field] === 'string' && isEncrypted(doc[field])) {
      try {
        doc[field] = decryptField(doc[field]);
      } catch {
        /* leave ciphertext if key mismatch */
      }
    }
  }
}

userSchema.pre('save', function () {
  const plainEmail = normalizeEmail(isEncrypted(this.email) ? decryptField(this.email) : this.email);
  const plainPhoneRaw = isEncrypted(this.phone) ? decryptField(this.phone) : this.phone;
  const normPhone = normalizePhone(plainPhoneRaw);
  const plainName = isEncrypted(this.name) ? decryptField(this.name) : this.name;
  const plainAddr = isEncrypted(this.address) ? decryptField(this.address) : this.address;

  if (plainEmail) this.emailHash = blindIndex(plainEmail, 'email');
  if (normPhone) this.phoneHash = blindIndex(normPhone, 'phone');

  if (shouldEncryptPII()) {
    this.name = encryptField(plainName);
    this.email = encryptField(plainEmail);
    if (plainPhoneRaw) this.phone = encryptField(plainPhoneRaw);
    if (plainAddr) this.address = encryptField(plainAddr);
    this.piiEncrypted = true;
  } else {
    this.email = plainEmail;
    this.piiEncrypted = false;
  }
});

userSchema.post('init', function (doc) {
  decryptUserDoc(doc);
});

userSchema.post('save', function (doc) {
  decryptUserDoc(doc);
});

function rewriteEmailPhoneFilter(query) {
  const filter = query.getFilter();
  if (!filter || typeof filter !== 'object') return;
  if (typeof filter.email === 'string' && !isEncrypted(filter.email)) {
    const clean = normalizeEmail(filter.email);
    const hash = blindIndex(clean, 'email');
    delete filter.email;
    filter.$and = [...(filter.$and || []), { $or: [{ emailHash: hash }, { email: clean }] }];
  }
  if (typeof filter.phone === 'string' && !isEncrypted(filter.phone)) {
    const clean = filter.phone.trim();
    const hash = blindIndex(clean, 'phone');
    delete filter.phone;
    filter.$and = [...(filter.$and || []), { $or: [{ phoneHash: hash }, { phone: clean }] }];
  }
}

for (const hook of ['find', 'findOne', 'findOneAndUpdate', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'countDocuments', 'exists']) {
  userSchema.pre(hook, function () {
    rewriteEmailPhoneFilter(this);
  });
}

userSchema.statics.findByEmail = function (email, extra = {}) {
  const clean = normalizeEmail(email);
  if (!clean) return Promise.resolve(null);
  return this.findOne({ ...extra, $or: [{ emailHash: blindIndex(clean, 'email') }, { email: clean }] });
};

userSchema.statics.findByPhone = function (phone, extra = {}) {
  const clean = String(phone || '').trim();
  const hash = blindIndex(clean, 'phone');
  if (!clean) return Promise.resolve(null);
  return this.findOne({ ...extra, $or: [...(hash ? [{ phoneHash: hash }] : []), { phone: clean }] });
};

userSchema.methods.comparePassword = function (plainPassword) {
  return verifyPassword(plainPassword, this.passwordHash);
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: isEncrypted(this.name) ? decryptField(this.name) : this.name,
    email: isEncrypted(this.email) ? decryptField(this.email) : this.email,
    avatar: this.avatar,
    gender: this.gender || 'male',
    role: this.role,
    restaurantId: this.restaurantId,
    deliveryPartnerId: this.deliveryPartnerId,
    phone: isEncrypted(this.phone) ? decryptField(this.phone) : this.phone,
    address: isEncrypted(this.address) ? decryptField(this.address) : this.address,
    mustRotatePassword: Boolean(this.mustRotatePassword),
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
