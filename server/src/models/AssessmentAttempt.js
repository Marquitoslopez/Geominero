import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  answers: [{ question: mongoose.Schema.Types.ObjectId, option: Number, text: { type: String, maxlength: 4000 } }],
  score: Number, maxScore: Number,
  status: { type: String, enum: ['submitted', 'graded'], default: 'submitted' },
  startedAt: { type: Date, default: Date.now }, submittedAt: Date,
  feedback: { type: String, default: '' }
}, { timestamps: true });
schema.index({ assessment: 1, student: 1, createdAt: -1 });
export default mongoose.model('AssessmentAttempt', schema);
