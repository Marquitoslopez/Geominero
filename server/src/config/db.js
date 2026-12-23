import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI. Configurá la conexión de MongoDB Atlas.');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE || 10)
  });
  console.log(`MongoDB conectado: ${mongoose.connection.host}/${mongoose.connection.name}`);
  mongoose.connection.on('error', err => console.error('Error de MongoDB:', err.message));
}
