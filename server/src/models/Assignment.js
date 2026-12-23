import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, required: true, maxlength: 12000 },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  dueDate: { type: Date },
  maxScore: { type: Number, default: 10, min: 1, max: 100 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['published', 'draft'], default: 'published' }
}, { timestamps: true });
schema.index({ subject: 1, status: 1, createdAt: -1 });
export default mongoose.model('Assignment', schema);
