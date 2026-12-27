import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import Resource from '../models/Resource.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';
import Subject from '../models/Subject.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { protect, allow } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const r = Router();
r.use(protect);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  const ok = /^(application\/pdf|image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(file.mimetype);
  cb(ok ? null : new Error('Formato no permitido. Usá PDF, JPG, PNG, WEBP, MP4 o WEBM.'), ok);
} });
const canTeach = async (subjectId, user) => user.role === 'admin' || Boolean(await Subject.exists({ _id: subjectId, teachers: user._id }));
const canSeeSubject = async (subjectId, user) => user.role === 'admin' || (user.role === 'teacher' ? canTeach(subjectId, user) : user.subjects.some(id => String(id) === String(subjectId)));
async function notifySubject(io, subjectId, title, message, link) {
  const students = await User.find({ role: 'student', active: true, subjects: subjectId }).select('_id');
  await notifyUsers(io, students.map(x => x._id), title, message, link);
}
function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ resource_type: 'auto', folder: 'geomine-campus-minero' }, (err, result) => err ? reject(err) : resolve(result));
    stream.end(file.buffer);
  });
}

r.get('/resources', async (req, res) => {
  const filter = req.user.role === 'student' ? { subject: { $in: req.user.subjects }, visible: true } : req.user.role === 'teacher' ? { subject: { $in: req.user.subjects }, visible: true } : {};
  if (req.query.subject) {
    if (req.user.role !== 'admin' && !req.user.subjects.some(id => String(id) === String(req.query.subject))) {
      return res.status(403).json({ message: 'No tenés acceso a los materiales de esta materia.' });
    }
    filter.subject = req.query.subject;
  }
  const rows = await Resource.find(filter).populate('subject', 'name code year semester').populate('createdBy', 'name').sort({ createdAt: -1 });
  res.json(rows);
});
r.post('/resources', allow('admin', 'teacher'), async (req, res) => {
  const { title, url, subject, type = 'other', description = '', unit = '' } = req.body;
  if (!title?.trim() || !url?.trim() || !subject) return res.status(400).json({ message: 'Título, enlace y materia son obligatorios.' });
  if (!await canTeach(subject, req.user)) return res.status(403).json({ message: 'No estás asignado a esta materia.' });
  const row = await Resource.create({ title: title.trim(), url, subject, type, description, unit, createdBy: req.user._id });
  await notifySubject(req.app.get('io'), subject, 'Nuevo material publicado', `${title} ya está disponible.`, `/materias/${subject}`);
  res.status(201).json(row);
});
r.post('/resources/upload', allow('admin', 'teacher'), upload.single('file'), async (req, res) => {
  const { title, subject, description = '', unit = '' } = req.body;
  if (!req.file) return res.status(400).json({ message: 'Seleccioná un archivo.' });
  if (!title?.trim() || !subject) return res.status(400).json({ message: 'Título y materia son obligatorios.' });
  if (!await canTeach(subject, req.user)) return res.status(403).json({ message: 'No estás asignado a esta materia.' });
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) return res.status(503).json({ message: 'La carga directa requiere configurar Cloudinary. Mientras tanto, publicá un enlace desde /resources.' });
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
  const result = await uploadToCloudinary(req.file);
  const mime = req.file.mimetype;
  const type = mime === 'application/pdf' ? 'pdf' : mime.startsWith('video/') ? 'video' : 'image';
  const row = await Resource.create({ title: title.trim(), url: result.secure_url, subject, type, description, unit, createdBy: req.user._id });
  await notifySubject(req.app.get('io'), subject, 'Nuevo material publicado', `${title} ya está disponible.`, `/materias/${subject}`);
  res.status(201).json(row);
});
r.delete('/resources/:id', allow('admin', 'teacher'), async (req, res) => {
  const item = await Resource.findById(req.params.id);
  if (!item) return res.status(404).json({ message: 'Material no encontrado.' });
  if (req.user.role === 'teacher' && String(item.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'No tenés permisos para eliminar este material.' });
  await item.deleteOne();
  res.json({ message: 'Material eliminado.' });
});
r.get('/assignments', async (req, res) => {
  const filter = req.user.role === 'student' ? { subject: { $in: req.user.subjects }, status: 'published' } : req.user.role === 'teacher' ? { createdBy: req.user._id } : {};
  if (req.query.subject) {
    if (req.user.role !== 'admin' && !req.user.subjects.some(id => String(id) === String(req.query.subject))) {
      return res.status(403).json({ message: 'No tenés acceso a las actividades de esta materia.' });
    }
    filter.subject = req.query.subject;
  }
  const rows = await Assignment.find(filter).populate('subject', 'name code year semester').populate('createdBy', 'name').sort({ createdAt: -1 });
  if (req.user.role !== 'student') return res.json(rows);
  const ids = rows.map(x => x._id);
  const submissions = await Submission.find({ assignment: { $in: ids }, student: req.user._id }).select('assignment status score submittedAt');
  const byAssignment = new Map(submissions.map(x => [String(x.assignment), x]));
  res.json(rows.map(a => ({ ...a.toObject(), mySubmission: byAssignment.get(String(a._id)) || null })));
});
r.post('/assignments', allow('admin', 'teacher'), async (req, res) => {
  const { title, description, subject, dueDate, maxScore = 10 } = req.body;
  if (!title?.trim() || !description?.trim() || !subject) return res.status(400).json({ message: 'Título, consigna y materia son obligatorios.' });
  if (!await canTeach(subject, req.user)) return res.status(403).json({ message: 'No estás asignado a esta materia.' });
  const a = await Assignment.create({ title: title.trim(), description, subject, dueDate: dueDate || undefined, maxScore, createdBy: req.user._id });
  await notifySubject(req.app.get('io'), subject, 'Nuevo trabajo práctico', `${title} fue publicado.`, '/trabajos');
  res.status(201).json(a);
});
r.patch('/assignments/:id', allow('admin', 'teacher'), async (req, res) => {
  const a = await Assignment.findById(req.params.id);
  if (!a) return res.status(404).json({ message: 'Actividad no encontrada.' });
  if (req.user.role === 'teacher' && (String(a.createdBy) !== String(req.user._id) || !await canTeach(a.subject, req.user))) return res.status(403).json({ message: 'Sin permisos.' });
  for (const key of ['title', 'description', 'dueDate', 'maxScore', 'status']) if (req.body[key] !== undefined) a[key] = req.body[key];
  await a.save(); res.json(a);
});
r.post('/assignments/:id/submit', allow('student'), async (req, res) => {
  const a = await Assignment.findById(req.params.id);
  if (!a || a.status !== 'published') return res.status(404).json({ message: 'Actividad no encontrada o no disponible.' });
  if (!req.user.subjects.some(id => String(id) === String(a.subject))) return res.status(403).json({ message: 'No estás inscripto a esta materia.' });
  const text = String(req.body.text || '').trim(); const fileUrl = String(req.body.fileUrl || '').trim();
  if (!text && !fileUrl) return res.status(400).json({ message: 'Escribí una respuesta o adjuntá un enlace.' });
  const late = a.dueDate && new Date() > a.dueDate;
  const row = await Submission.findOneAndUpdate({ assignment: a._id, student: req.user._id }, { $set: { text, fileUrl, submittedAt: new Date(), status: late ? 'late' : 'submitted', score: undefined, feedback: '' } }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
  res.status(201).json(row);
});
r.get('/assignments/:id/submissions', allow('admin', 'teacher'), async (req, res) => {
  const a = await Assignment.findById(req.params.id);
  if (!a) return res.status(404).json({ message: 'Actividad no encontrada.' });
  if (req.user.role === 'teacher' && !await canTeach(a.subject, req.user)) return res.status(403).json({ message: 'Sin permisos.' });
  res.json(await Submission.find({ assignment: a._id }).populate('student', 'name email legajo').sort({ submittedAt: 1 }));
});
r.patch('/submissions/:id/grade', allow('admin', 'teacher'), async (req, res) => {
  const sub = await Submission.findById(req.params.id).populate('assignment');
  if (!sub) return res.status(404).json({ message: 'Entrega no encontrada.' });
  if (req.user.role === 'teacher' && !await canTeach(sub.assignment.subject, req.user)) return res.status(403).json({ message: 'Sin permisos.' });
  const score = Number(req.body.score);
  if (!Number.isFinite(score) || score < 0 || score > sub.assignment.maxScore) return res.status(400).json({ message: `La nota debe estar entre 0 y ${sub.assignment.maxScore}.` });
  sub.score = score; sub.feedback = String(req.body.feedback || ''); sub.status = 'graded'; await sub.save();
  await notifyUsers(req.app.get('io'), [sub.student], 'Trabajo corregido', `Tu entrega de ${sub.assignment.title} fue corregida.`, '/trabajos');
  res.json(sub);
});
r.get('/analytics/overview', allow('admin', 'teacher'), async (req, res) => {
  const subjectFilter = req.user.role === 'teacher' ? { $in: await Subject.find({ teachers: req.user._id }).distinct('_id') } : null;
  const assignmentQuery = subjectFilter ? { subject: subjectFilter } : {};
  const assignments = await Assignment.find(assignmentQuery).select('_id subject title maxScore');
  const assignmentIds = assignments.map(a => a._id);
  const submissions = await Submission.find({ assignment: { $in: assignmentIds } }).populate('student', 'name email legajo').populate('assignment', 'title maxScore subject');
  const students = await User.countDocuments({ role: 'student', active: true, ...(subjectFilter ? { subjects: subjectFilter } : {}) });
  const graded = submissions.filter(s => s.status === 'graded');
  const average = graded.length ? Math.round(graded.reduce((sum, s) => sum + s.score, 0) / graded.length * 100) / 100 : null;
  res.json({ students, assignments: assignments.length, submissions: submissions.length, pending: submissions.filter(s => s.status !== 'graded').length, graded: graded.length, average, submissionsDetail: submissions });
});
export default r;
