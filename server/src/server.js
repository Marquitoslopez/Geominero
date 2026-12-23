import 'dotenv/config';
import http from 'http';
import { Server } from 'socket.io';
import app from './app.js';
import { connectDB } from './config/db.js';

const port = Number(process.env.PORT || 4000);
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  console.error('JWT_SECRET debe tener al menos 32 caracteres en producción.');
  process.exit(1);
}
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(x => x.trim());
const io = new Server(server, { cors: { origin: allowedOrigins, methods: ['GET', 'POST'] } });
app.set('io', io);
io.on('connection', socket => {
  // La autenticación de sockets se realiza con el token JWT, no con un ID enviado libremente.
  socket.on('auth:join', async token => {
    try {
      const jwt = await import('jsonwebtoken');
      const decoded = jwt.default.verify(token, process.env.JWT_SECRET);
      socket.join(`user:${decoded.id}`);
    } catch { socket.disconnect(true); }
  });
});
connectDB()
  .then(() => server.listen(port, '0.0.0.0', () => console.log(`GeoMine API escuchando en ${port}`)))
  .catch(err => { console.error('No se pudo iniciar:', err.message); process.exit(1); });
