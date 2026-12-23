const mongoose = require('mongoose');
const { Schema } = mongoose;
const settingsSchema = new Schema({
  _id: { type: String, default: 'dispatch' },
  radiusKm: { type: Number, default: 30, min: 0.1, max: 300 },
  countdown: { type: Number, default: 30, min: 5, max: 300 },
  payout: { type: Number, default: 60, min: 0, max: 10000 },
});
const offerSchema = new Schema({
  rider: { type: Schema.Types.ObjectId, required: true },
  order: { type: Schema.Types.ObjectId, required: true },
  round: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
  state: { type: String, enum: ['sent', 'accepted', 'declined', 'expired'], default: 'sent' },
  payout: Number,
}, { timestamps: true });
offerSchema.index({ rider: 1, order: 1, round: 1 }, { unique: true });
offerSchema.index({ rider: 1, state: 1, expiresAt: 1 });
offerSchema.index({ order: 1, round: 1, expiresAt: 1 });
const Settings = mongoose.model('DispatchSettings', settingsSchema);
const Offer = mongoose.model('DeliveryOffer', offerSchema);
async function settings() {
  return await Settings.findById('dispatch') || new Settings();
}
module.exports = { Offer, Settings, settings };
