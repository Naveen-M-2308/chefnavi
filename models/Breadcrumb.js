const mongoose = require('mongoose');
const { Schema } = mongoose;
const schema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
  rider: { type: Schema.Types.ObjectId, ref: 'DeliveryPartner', required: true },
  phase: { type: String, enum: ['pickup', 'delivery'], required: true },
  lat: Number, lng: Number, heading: Number, speedKmh: Number, accuracy: Number,
  at: { type: Date, required: true, expires: 86400 },
}, { versionKey: false });
schema.index({ order: 1, phase: 1, at: 1 });
module.exports = mongoose.model('Breadcrumb', schema);
