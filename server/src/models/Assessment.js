import mongoose from 'mongoose';
const questionSchema = new mongoose.Schema({
  prompt: { type: String, required: true, trim: true, maxlength: 2000 },
  type: { type: String, enum: ['single', 'truefalse', 'short'], default: 'single' },
  options: [{ type: String, trim: true, maxlength: 500 }],
  correctOption: { type: Number, min: 0 },
  points: { type: Number, default: 1, min: 0.1, max: 100 }
}, { _id: true });
const schema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  instructions: { type: String, default: '', maxlength: 8000 },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
  questions: { type: [questionSchema], validate: v => v.length > 0 },
  startsAt: Date, endsAt: Date, durationMinutes: { type: Number, default: 30, min: 1, max: 300 },
  attemptsAllowed: { type: Number, default: 1, min: 1, max: 10 },
  published: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });
schema.index({ subject: 1, published: 1, startsAt: 1 });
export default mongoose.model('Assessment', schema);
