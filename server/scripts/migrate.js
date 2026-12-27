import 'dotenv/config';
import mongoose from 'mongoose';
import Subject from '../src/models/Subject.js';
import User from '../src/models/User.js';
import CourseUnit from '../src/models/CourseUnit.js';
import Assessment from '../src/models/Assessment.js';
import AssessmentAttempt from '../src/models/AssessmentAttempt.js';
import CalendarEvent from '../src/models/CalendarEvent.js';
import AuditLog from '../src/models/AuditLog.js';

// Migración aditiva e idempotente: no elimina ni reemplaza documentos existentes.
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('Falta MONGODB_URI. Configurá server/.env antes de migrar.');
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const subjects = await Subject.find({ active: true }).select('_id teachers').lean();
  let linked = 0;
  for (const subject of subjects) {
    for (const teacherId of subject.teachers || []) {
      const result = await User.updateOne({ _id: teacherId, role: 'teacher' }, { $addToSet: { subjects: subject._id } });
      linked += result.modifiedCount || 0;
    }
  }
  // Crear índices declarados en los modelos, sin borrar colecciones ni datos.
  await Promise.all([Subject, User, CourseUnit, Assessment, AssessmentAttempt, CalendarEvent, AuditLog].map(Model => Model.createIndexes()));
  console.log(`Migración completada. Materias revisadas: ${subjects.length}. Vinculaciones docentes agregadas: ${linked}.`);
} finally {
  await mongoose.disconnect();
}
