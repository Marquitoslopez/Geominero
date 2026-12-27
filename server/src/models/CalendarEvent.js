import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, default: '', maxlength: 4000 },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
  startsAt: { type: Date, required: true }, endsAt: Date,
  audience: { type: String, enum: ['all', 'students', 'teachers'], default: 'all' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
schema.index({ startsAt: 1 });
export default mongoose.model('CalendarEvent', schema);
