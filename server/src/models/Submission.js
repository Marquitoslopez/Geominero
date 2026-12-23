import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '', maxlength: 20000 },
  fileUrl: { type: String, default: '' },
  submittedAt: { type: Date, default: Date.now },
  score: { type: Number, min: 0 },
  feedback: { type: String, default: '' },
  status: { type: String, enum: ['submitted', 'late', 'graded'], default: 'submitted' }
}, { timestamps: true });
schema.index({ assignment: 1, student: 1 }, { unique: true });
schema.index({ student: 1, status: 1 });
export default mongoose.model('Submission', schema);
