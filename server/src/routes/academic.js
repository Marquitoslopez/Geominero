import { Router } from 'express';
import CourseUnit from '../models/CourseUnit.js';
import Assessment from '../models/Assessment.js';
import AssessmentAttempt from '../models/AssessmentAttempt.js';
import CalendarEvent from '../models/CalendarEvent.js';
import AuditLog from '../models/AuditLog.js';
import Subject from '../models/Subject.js';
import User from '../models/User.js';
import { protect, allow } from '../middleware/auth.js';
import { notifyUsers } from '../utils/notify.js';

const r = Router(); r.use(protect);
const canTeach = async (subjectId, user) => user.role === 'admin' || Boolean(await Subject.exists({ _id: subjectId, teachers: user._id }));
const canAccess = async (subjectId, user) => user.role === 'admin' || (user.role === 'teacher' ? canTeach(subjectId, user) : user.subjects.some(id => String(id) === String(subjectId)));
async function audit(req, action, entity, entityId = '', details = '') {
  await AuditLog.create({ actor: req.user._id, action, entity, entityId: String(entityId), details, ip: req.ip });
}
async function notifySubject(io, subjectId, title, message, link) {
  const students = await User.find({ role: 'student', active: true, subjects: subjectId }).select('_id');
  await notifyUsers(io, students.map(x => x._id), title, message, link);
}

// Unidades y módulos de cada materia
r.get('/subjects/:subjectId/units', async (req, res) => {
  if (!await canAccess(req.params.subjectId, req.user)) return res.status(403).json({ message: 'No tenés acceso a esta materia.' });
  const filter = { subject: req.params.subjectId };
  if (req.user.role === 'student') filter.published = true;
  res.json(await CourseUnit.find(filter).sort({ order: 1, createdAt: 1 }));
});
r.post('/subjects/:subjectId/units', allow('admin', 'teacher'), async (req, res) => {
  if (!await canTeach(req.params.subjectId, req.user)) return res.status(403).json({ message: 'No estás asignado a esta materia.' });
  const { title, description = '', order = 1 } = req.body;
  if (!title?.trim()) return res.status(400).json({ message: 'El título de la unidad es obligatorio.' });
  const unit = await CourseUnit.create({ subject: req.params.subjectId, title: title.trim(), description, order, createdBy: req.user._id });
  await audit(req, 'create', 'CourseUnit', unit._id, unit.title);
  res.status(201).json(unit);
});
r.patch('/units/:id', allow('admin', 'teacher'), async (req, res) => {
  const unit = await CourseUnit.findById(req.params.id);
  if (!unit) return res.status(404).json({ message: 'Unidad no encontrada.' });
  if (!await canTeach(unit.subject, req.user)) return res.status(403).json({ message: 'Sin permisos.' });
  for (const key of ['title', 'description', 'order', 'published']) if (req.body[key] !== undefined) unit[key] = req.body[key];
  await unit.save(); await audit(req, 'update', 'CourseUnit', unit._id, unit.title); res.json(unit);
});
r.delete('/units/:id', allow('admin', 'teacher'), async (req, res) => {
  const unit = await CourseUnit.findById(req.params.id);
  if (!unit) return res.status(404).json({ message: 'Unidad no encontrada.' });
  if (!await canTeach(unit.subject, req.user)) return res.status(403).json({ message: 'Sin permisos.' });
  await unit.deleteOne(); await audit(req, 'delete', 'CourseUnit', unit._id, unit.title); res.json({ message: 'Unidad eliminada.' });
});

// Evaluaciones: las respuestas correctas nunca se envían al alumno antes de entregar.
r.get('/assessments', async (req, res) => {
  const subjectIds = req.user.role === 'admin' ? null : req.user.role === 'teacher'
    ? await Subject.find({ teachers: req.user._id }).distinct('_id') : req.user.subjects;
  const filter = subjectIds ? { subject: { $in: subjectIds } } : {};
  if (req.user.role === 'student') filter.published = true;
  const rows = await Assessment.find(filter).populate('subject', 'name year semester').sort({ startsAt: 1, createdAt: -1 });
  const result = await Promise.all(rows.map(async item => {
    const obj = item.toObject();
    if (req.user.role === 'student') {
      obj.questions = obj.questions.map(({ _id, prompt, type, options, points }) => ({ _id, prompt, type, options, points }));
      obj.attemptsUsed = await AssessmentAttempt.countDocuments({ assessment: item._id, student: req.user._id });
      obj.myAttempts = await AssessmentAttempt.find({ assessment: item._id, student: req.user._id }).select('score maxScore status submittedAt').sort({ createdAt: -1 });
    }
    return obj;
  })); res.json(result);
});
r.post('/assessments', allow('admin', 'teacher'), async (req, res) => {
  const { title, instructions = '', subject, questions, startsAt, endsAt, durationMinutes = 30, attemptsAllowed = 1, published = false } = req.body;
  if (!title?.trim() || !subject || !Array.isArray(questions) || !questions.length) return res.status(400).json({ message: 'Completá título, materia y al menos una pregunta.' });
  if (!await canTeach(subject, req.user)) return res.status(403).json({ message: 'No estás asignado a esta materia.' });
  for (const q of questions) {
    if (!q.prompt?.trim()) return res.status(400).json({ message: 'Todas las preguntas deben tener consigna.' });
    if (q.type !== 'short' && (!Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.correctOption) || q.correctOption < 0 || q.correctOption >= q.options.length)) return res.status(400).json({ message: 'Revisá las opciones y respuesta correcta de cada pregunta.' });
  }
  const row = await Assessment.create({ title, instructions, subject, questions, startsAt: startsAt || undefined, endsAt: endsAt || undefined, durationMinutes, attemptsAllowed, published, createdBy: req.user._id });
  if (published) await notifySubject(req.app.get('io'), subject, 'Nueva evaluación disponible', `${title} ya está disponible.`, '/evaluaciones');
  await audit(req, 'create', 'Assessment', row._id, title); res.status(201).json(row);
});
r.post('/assessments/:id/submit', allow('student'), async (req, res) => {
  const assessment = await Assessment.findById(req.params.id);
  if (!assessment || !assessment.published) return res.status(404).json({ message: 'Evaluación no disponible.' });
  if (!req.user.subjects.some(id => String(id) === String(assessment.subject))) return res.status(403).json({ message: 'No estás inscripto en esta materia.' });
  const now = new Date();
  if (assessment.startsAt && now < assessment.startsAt) return res.status(400).json({ message: 'La evaluación todavía no comenzó.' });
  if (assessment.endsAt && now > assessment.endsAt) return res.status(400).json({ message: 'El plazo de la evaluación finalizó.' });
  if (await AssessmentAttempt.countDocuments({ assessment: assessment._id, student: req.user._id }) >= assessment.attemptsAllowed) return res.status(409).json({ message: 'Alcanzaste la cantidad máxima de intentos.' });
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  let score = 0, maxScore = 0, hasManual = false;
  const safeAnswers = [];
  for (const question of assessment.questions) {
    maxScore += question.points;
    const answer = answers.find(a => String(a.question) === String(question._id));
    if (question.type === 'short') { hasManual = true; safeAnswers.push({ question: question._id, text: String(answer?.text || '').slice(0, 4000) }); }
    else { const option = Number(answer?.option); if (Number.isInteger(option) && option === question.correctOption) score += question.points; safeAnswers.push({ question: question._id, option: Number.isInteger(option) ? option : -1 }); }
  }
  const attempt = await AssessmentAttempt.create({ assessment: assessment._id, student: req.user._id, answers: safeAnswers, score: hasManual ? undefined : score, maxScore, status: hasManual ? 'submitted' : 'graded', submittedAt: now });
  await audit(req, 'submit', 'AssessmentAttempt', attempt._id, assessment.title);
  res.status(201).json({ message: hasManual ? 'Evaluación entregada. Las respuestas de desarrollo quedan pendientes de corrección.' : 'Evaluación corregida automáticamente.', attempt: { id: attempt._id, score: attempt.score, maxScore, status: attempt.status } });
});
r.get('/assessments/:id/attempts', allow('admin', 'teacher'), async (req, res) => {
  const a = await Assessment.findById(req.params.id); if (!a) return res.status(404).json({ message: 'Evaluación no encontrada.' });
  if (!await canTeach(a.subject, req.user)) return res.status(403).json({ message: 'Sin permisos.' });
  res.json(await AssessmentAttempt.find({ assessment: a._id }).populate('student', 'name email legajo').sort({ submittedAt: 1 }));
});
r.patch('/attempts/:id/grade', allow('admin', 'teacher'), async (req, res) => {
  const attempt = await AssessmentAttempt.findById(req.params.id).populate('assessment');
  if (!attempt) return res.status(404).json({ message: 'Intento no encontrado.' });
  if (!await canTeach(attempt.assessment.subject, req.user)) return res.status(403).json({ message: 'Sin permisos.' });
  const score = Number(req.body.score);
  if (!Number.isFinite(score) || score < 0 || score > attempt.maxScore) return res.status(400).json({ message: `La nota debe estar entre 0 y ${attempt.maxScore}.` });
  attempt.score = score; attempt.feedback = String(req.body.feedback || ''); attempt.status = 'graded'; await attempt.save();
  await notifyUsers(req.app.get('io'), [attempt.student], 'Evaluación corregida', `${attempt.assessment.title} ya tiene una devolución.`, '/evaluaciones');
  await audit(req, 'grade', 'AssessmentAttempt', attempt._id, `Puntaje ${score}/${attempt.maxScore}`); res.json(attempt);
});

// Agenda institucional. Los alumnos ven eventos generales y de sus materias.
r.get('/calendar', async (req, res) => {
  const filter = { audience: { $in: ['all', req.user.role === 'student' ? 'students' : req.user.role === 'teacher' ? 'teachers' : 'all'] } };
  if (req.user.role === 'student') filter.$or = [{ subject: null }, { subject: { $in: req.user.subjects } }];
  if (req.user.role === 'teacher') filter.$or = [{ subject: null }, { subject: { $in: await Subject.find({ teachers: req.user._id }).distinct('_id') } }];
  res.json(await CalendarEvent.find(filter).populate('subject', 'name').sort({ startsAt: 1 }).limit(250));
});
r.post('/calendar', allow('admin', 'teacher'), async (req, res) => {
  const { title, description = '', subject = null, startsAt, endsAt, audience = 'all' } = req.body;
  if (!title?.trim() || !startsAt) return res.status(400).json({ message: 'Título y fecha de inicio son obligatorios.' });
  if (subject && !await canTeach(subject, req.user)) return res.status(403).json({ message: 'No estás asignado a esa materia.' });
  const event = await CalendarEvent.create({ title, description, subject: subject || null, startsAt, endsAt, audience, createdBy: req.user._id });
  const recipients = await User.find({ active: true, ...(audience === 'students' ? { role: 'student' } : audience === 'teachers' ? { role: 'teacher' } : {}), ...(subject ? { subjects: subject } : {}) }).select('_id');
  await notifyUsers(req.app.get('io'), recipients.map(x => x._id), 'Nuevo evento en el calendario', title, '/calendario');
  await audit(req, 'create', 'CalendarEvent', event._id, title); res.status(201).json(event);
});
r.delete('/calendar/:id', allow('admin', 'teacher'), async (req, res) => {
  const event = await CalendarEvent.findById(req.params.id); if (!event) return res.status(404).json({ message: 'Evento no encontrado.' });
  if (req.user.role === 'teacher' && String(event.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'Sin permisos.' });
  await event.deleteOne(); await audit(req, 'delete', 'CalendarEvent', event._id, event.title); res.json({ message: 'Evento eliminado.' });
});
r.get('/audit', allow('admin'), async (req, res) => res.json(await AuditLog.find().populate('actor', 'name email role').sort({ createdAt: -1 }).limit(300)));
r.get('/dashboard', async (req, res) => {
  const subjectIds = req.user.role === 'admin' ? await Subject.find({ active: true }).distinct('_id') : req.user.role === 'teacher' ? await Subject.find({ teachers: req.user._id, active: true }).distinct('_id') : req.user.subjects;
  const [subjects, resources, assignments, assessments, upcoming, submissions] = await Promise.all([
    Subject.countDocuments({ _id: { $in: subjectIds }, active: true }),
    (await import('../models/Resource.js')).default.countDocuments({ subject: { $in: subjectIds }, visible: true }),
    (await import('../models/Assignment.js')).default.countDocuments({ subject: { $in: subjectIds }, status: 'published' }),
    Assessment.countDocuments({ subject: { $in: subjectIds }, published: true }),
    CalendarEvent.find({ startsAt: { $gte: new Date() }, $or: [{ subject: null }, { subject: { $in: subjectIds } }] }).sort({ startsAt: 1 }).limit(5).populate('subject', 'name'),
    AssessmentAttempt.find(req.user.role === 'student' ? { student: req.user._id } : { assessment: { $in: await Assessment.find({ subject: { $in: subjectIds } }).distinct('_id') } }).select('score maxScore status')
  ]);
  const graded = submissions.filter(s => Number.isFinite(s.score));
  res.json({ counts: { subjects, resources, assignments, assessments }, upcoming, performance: { attempts: submissions.length, graded: graded.length, average: graded.length ? Math.round(graded.reduce((n, x) => n + (x.score / (x.maxScore || 1)) * 100, 0) / graded.length) : null } });
});
export default r;
