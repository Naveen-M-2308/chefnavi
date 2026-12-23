const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  actor: mongoose.Schema.Types.ObjectId, role: String, method: String, route: String,
  resource: String, status: Number, at: { type: Date, default: Date.now, expires: '90d' },
});
const pending = new Set();
schema.statics.record = function (entry) {
  const write = this.create(entry).catch(() => console.warn('[security] Audit write failed'));
  pending.add(write);
  write.finally(() => pending.delete(write));
};
schema.statics.flush = () => Promise.all(pending);
module.exports = mongoose.model('AuditEvent', schema);
