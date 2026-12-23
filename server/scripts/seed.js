import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import Subject from '../src/models/Subject.js';
import User from '../src/models/User.js';

const subjects = [
  [1,1,'Comprensión y Producción de Textos'],[1,1,'Contexto Socio Económico Productivo'],[1,1,'Inglés Técnico I'],[1,1,'Química Aplicada I'],[1,1,'Matemática Aplicada I'],[1,1,'Geología'],
  [1,2,'Inglés Técnico II'],[1,2,'Química Aplicada II'],[1,2,'Matemática Aplicada II'],[1,2,'Física Aplicada I'],[1,2,'Técnicas de Prospección'],[1,2,'Práctica Profesionalizante I'],
  [2,1,'Seguridad e Higiene'],[2,1,'Inglés Técnico III'],[2,1,'Física Aplicada II'],[2,1,'Mineralogía y Petrografía'],[2,1,'Práctica Profesionalizante II'],
  [2,2,'Explotación Minera'],[2,2,'Prospección Geofísica I'],[2,2,'Prospección Geoquímica I'],[2,2,'Economía y Costos de Exploración'],[2,2,'Gestión Ambiental Minera'],[2,2,'Práctica Profesionalizante III'],
  [3,1,'Ética y Deontología Profesional'],[3,1,'Elementos de Perforación'],[3,1,'Yacimientos Minerales y Rocas de Aplicación'],[3,1,'Fotointerpretación y Geomorfología'],[3,1,'Práctica Profesionalizante IV'],
  [3,2,'Marco Jurídico'],[3,2,'Prospección Geofísica II'],[3,2,'Explotación Minera y Desarrollo Sustentable'],[3,2,'Práctica Profesionalizante V']
];

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Definí MONGODB_URI antes de ejecutar la precarga.');
  await mongoose.connect(process.env.MONGODB_URI);
  for (let i = 0; i < subjects.length; i++) {
    const [year, semester, name] = subjects[i];
    const code = `${year}${semester}-${String(i + 1).padStart(2, '0')}`;
    await Subject.updateOne({ name, year, semester }, { $setOnInsert: { code, name, year, semester } }, { upsert: true });
  }
  if (process.env.ADMIN_NAME && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    if (process.env.ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD debe tener al menos 8 caracteres.');
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const exists = await User.exists({ email });
    if (!exists) {
      await User.create({ name: process.env.ADMIN_NAME.trim(), email, password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12), role: 'admin' });
      console.log(`Administrador creado: ${email}`);
    } else console.log(`El administrador ${email} ya existe; no se modificó su contraseña.`);
  } else console.log('No se creó administrador: completá ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD para hacerlo.');
  console.log(`Precarga finalizada: ${subjects.length} materias oficiales verificadas.`);
}
main().catch(err => { console.error('Falló la precarga:', err.message); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); });
