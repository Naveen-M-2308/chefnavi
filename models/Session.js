const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, index: true, required: true },
  device: String,
  refreshTokenHash: { type: String, default: '', select: false, index: true },
  refreshExpiresAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  expiresAt: { type: Date, expires: 0, required: true },
}, { timestamps: true });

module.exports = mongoose.model('Session', schema);
