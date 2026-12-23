import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Subject from '../models/Subject.js';
import { protect, allow } from '../middleware/auth.js';
const r = Router();
const publicUser = u => ({ id: u._id, name: u.name, email: u.email, role: u.role, legajo: u.legajo, active: u.active });
r.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = await User.findOne({ email }).select('+password');
  if (!user || !user.active || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Correo o contraseña incorrectos' });
  if (!process.env.JWT_SECRET) return res.status(500).json({ message: 'El servidor no tiene configurada la firma de sesiones.' });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '12h', issuer: 'geomine-campus' });
  res.json({ token, user: publicUser(user) });
});
r.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));
r.post('/users', protect, allow('admin'), async (req, res) => {
  const { name, email, password, role = 'student', legajo } = req.body;
  if (!name?.trim() || !email?.trim() || !password || !['admin', 'teacher', 'student'].includes(role)) return res.status(400).json({ message: 'Completá nombre, correo, contraseña y rol válido.' });
  if (String(password).length < 8) return res.status(400).json({ message: 'La contraseña debe tener al menos 8 caracteres.' });
  const normalized = email.trim().toLowerCase();
  if (await User.exists({ email: normalized })) return res.status(409).json({ message: 'Ya existe un usuario con ese correo.' });
  const user = await User.create({ name: name.trim(), email: normalized, password: await bcrypt.hash(password, 12), role, legajo });
  res.status(201).json({ user: publicUser(user) });
});
r.get('/users', protect, allow('admin'), async (req, res) => {
  const filter = {};
  if (req.query.role && ['admin', 'teacher', 'student'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.active === 'true' || req.query.active === 'false') filter.active = req.query.active === 'true';
  const users = await User.find(filter).select('-password').populate('subjects', 'name code year semester').sort({ name: 1 });
  res.json(users);
});
r.patch('/users/:id/status', protect, allow('admin'), async (req, res) => {
  if (typeof req.body.active !== 'boolean') return res.status(400).json({ message: 'El campo active debe ser verdadero o falso.' });
  if (String(req.user._id) === req.params.id) return res.status(400).json({ message: 'No podés desactivar tu propia cuenta.' });
  const user = await User.findByIdAndUpdate(req.params.id, { active: req.body.active === true }, { new: true, runValidators: true }).select('-password');
  if (!user) return res.status(404).json({ message: 'Usuario no encontrado.' });
  res.json({ user: publicUser(user) });
});
r.post('/users/:id/subjects', protect, allow('admin'), async (req, res) => {
  const { subjectId } = req.body;
  const [user, subject] = await Promise.all([User.findById(req.params.id), Subject.findById(subjectId)]);
  if (!user || user.role !== 'student') return res.status(404).json({ message: 'Alumno no encontrado.' });
  if (!subject) return res.status(404).json({ message: 'Materia no encontrada.' });
  await User.updateOne({ _id: user._id }, { $addToSet: { subjects: subject._id } });
  res.json({ message: 'Alumno inscripto a la materia.' });
});
r.delete('/users/:id/subjects/:subjectId', protect, allow('admin'), async (req, res) => {
  const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'student' }, { $pull: { subjects: req.params.subjectId } }, { new: true });
  if (!user) return res.status(404).json({ message: 'Alumno no encontrado.' });
  res.json({ message: 'Inscripción quitada.' });
});
export default r;
