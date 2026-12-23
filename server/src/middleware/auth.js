import jwt from 'jsonwebtoken';
import User from '../models/User.js';
export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Autenticación requerida' });
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET no configurado');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.active) return res.status(401).json({ message: 'Sesión inválida o usuario desactivado' });
    req.user = user;
    next();
  } catch { return res.status(401).json({ message: 'Token inválido o vencido' }); }
}
export const allow = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'No tenés permisos para esta acción' });
