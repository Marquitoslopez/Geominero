import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  action: { type: String, required: true, maxlength: 100 },
  entity: { type: String, required: true, maxlength: 100 },
  entityId: { type: String, default: '' },
  details: { type: String, default: '', maxlength: 1000 },
  ip: { type: String, default: '' }
}, { timestamps: true });
schema.index({ createdAt: -1 });
export default mongoose.model('AuditLog', schema);
