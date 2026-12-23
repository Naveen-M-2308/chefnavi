const mongoose = require('mongoose');

// Keep the priced cart until capture, including when the browser closes at payment.
const schema = new mongoose.Schema({
  _id: String,
  digest: { type: String, required: true },
  draft: mongoose.Schema.Types.Mixed,
  gatewayOrder: { type: String, unique: true, sparse: true },
  amount: Number,
  leaseUntil: Date,
  expiresAt: { type: Date, expires: 0, required: true },
});
module.exports = mongoose.model('CheckoutAttempt', schema);
