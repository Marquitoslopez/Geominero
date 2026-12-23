import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true }, message: { type: String, required: true },
  link: { type: String, default: '' }, read: { type: Boolean, default: false }
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
export default mongoose.model('Notification', schema);
