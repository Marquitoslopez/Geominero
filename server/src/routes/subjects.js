import { Router } from 'express';
import Subject from '../models/Subject.js';
import User from '../models/User.js';
import { protect, allow } from '../middleware/auth.js';
const r = Router();
r.use(protect);
r.get('/', async (req, res) => {
  // El plan de estudios es visible para todos los usuarios autenticados.
  // La inscripción y la asignación docente se controlan al consultar materiales y actividades.
  const rows = await Subject.find({ active: true }).populate('teachers', 'name email').sort({ year: 1, semester: 1, name: 1 });
  res.json(rows);
});
r.post('/', allow('admin'), async (req, res) => {
  const { code, name, year, semester, description } = req.body;
  if (!code?.trim() || !name?.trim()) return res.status(400).json({ message: 'Código y nombre son obligatorios.' });
  const s = await Subject.create({ code: code.trim(), name: name.trim(), year, semester, description });
  res.status(201).json(s);
});
r.patch('/:id', allow('admin'), async (req, res) => {
  const allowed = ['code', 'name', 'year', 'semester', 'description', 'active'];
  const changes = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  const s = await Subject.findByIdAndUpdate(req.params.id, changes, { new: true, runValidators: true }).populate('teachers', 'name email');
  if (!s) return res.status(404).json({ message: 'Materia no encontrada.' });
  res.json(s);
});
r.post('/:id/teachers', allow('admin'), async (req, res) => {
  const { teacherId } = req.body;
  const [teacher, subject] = await Promise.all([User.findOne({ _id: teacherId, role: 'teacher' }), Subject.findById(req.params.id)]);
  if (!teacher) return res.status(404).json({ message: 'Profesor no encontrado.' });
  if (!subject) return res.status(404).json({ message: 'Materia no encontrada.' });
  await Subject.updateOne({ _id: subject._id }, { $addToSet: { teachers: teacher._id } });
  await User.updateOne({ _id: teacher._id }, { $addToSet: { subjects: subject._id } });
  res.json(await Subject.findById(subject._id).populate('teachers', 'name email'));
});
r.delete('/:id/teachers/:teacherId', allow('admin'), async (req, res) => {
  await Subject.updateOne({ _id: req.params.id }, { $pull: { teachers: req.params.teacherId } });
  await User.updateOne({ _id: req.params.teacherId }, { $pull: { subjects: req.params.id } });
  res.json({ message: 'Docente quitado de la materia.' });
});
export default r;
