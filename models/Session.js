const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, index: true, required: true },
  device: String,
  expiresAt: { type: Date, expires: 0, required: true },
}, { timestamps: true });
module.exports = mongoose.model('Session', schema);
