
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import auth from './routes/auth.js';
import subjects from './routes/subjects.js';
import learning from './routes/learning.js';
import notifications from './routes/notifications.js';
import academic from './routes/academic.js';

const app = express();

// Render funciona detrás de un proxy.
app.set('trust proxy', 1);

const normalizeOrigin = (value) => {
  try {
    return new URL(value.trim()).origin;
  } catch {
    return value.trim().replace(/\/+$/, '');
  }
};

// Dominios autorizados.
const allowedOrigins = new Set([
  'https://client-six-cyan-53.vercel.app',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .filter(Boolean)
    .map(normalizeOrigin)
]);

app.disable('x-powered-by');

// CORS para la API HTTP.
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(normalizeOrigin(origin))) {
      return callback(null, true);
    }

    console.warn(`Origen CORS no autorizado: ${origin}`);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  optionsSuccessStatus: 204
};

// CORS debe ejecutarse antes de las rutas.
app.use(cors(corsOptions));

app.use(helmet());

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Limitador: no contar las solicitudes OPTIONS.
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS'
}));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'GeoMine Campus Minero',
    developer: 'Group Lopez'
  });
});

app.use('/api/auth', auth);
app.use('/api/subjects', subjects);
app.use('/api/learning', learning);
app.use('/api/notifications', notifications);
app.use('/api/academic', academic);

app.use((req, res) => {
  res.status(404).json({ message: 'Ruta no encontrada' });
});

app.use((err, req, res, next) => {
  console.error(err);

  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Ya existe un registro con esos datos.'
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message: 'Identificador inválido.'
    });
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'El archivo supera el tamaño máximo permitido.'
    });
  }

  if (err.message?.startsWith('Formato no permitido')) {
    return res.status(400).json({ message: err.message });
  }

  res.status(err.status || 500).json({
    message: process.env.NODE_ENV === 'production'
      ? 'Error interno del servidor'
      : err.message || 'Error interno'
  });
});

export default app;
