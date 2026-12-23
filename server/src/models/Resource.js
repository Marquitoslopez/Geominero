import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, default: '', maxlength: 4000 },
  type: { type: String, enum: ['pdf', 'video', 'link', 'document', 'image', 'other'], default: 'other' },
  url: { type: String, required: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  unit: { type: String, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  visible: { type: Boolean, default: true }
}, { timestamps: true });
schema.index({ subject: 1, visible: 1, createdAt: -1 });
export default mongoose.model('Resource', schema);
