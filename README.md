# GeoMine Campus Minero
**Desarrollado por Group Lopez**

Campus virtual para la Tecnicatura Superior en Prospección y Exploración Minera. Stack: React + Vite, Node.js + Express, MongoDB Atlas/Mongoose y Socket.IO.

## 1. Requisitos
- Node.js 20 o superior (recomendado Node 22 LTS).
- npm 10 o superior.
- Cuenta gratuita de MongoDB Atlas.

## 2. Preparar MongoDB Atlas (desde Chrome)
1. Entrá a https://cloud.mongodb.com/ e iniciá sesión.
2. Creá un proyecto y un cluster gratuito (M0) si todavía no tenés uno.
3. En **Database Access**, creá un usuario de base de datos y guardá su contraseña. No es el usuario con el que iniciás sesión en MongoDB Atlas.
4. En **Network Access**, agregá la IP desde la que vas a conectarte. Para pruebas podés habilitar `0.0.0.0/0`; restringila antes de un uso sensible/producción.
5. En **Database > Connect > Drivers**, elegí Node.js y copiá la URI `mongodb+srv://...`.
6. Reemplazá usuario y contraseña en la URI. Si la contraseña tiene caracteres especiales (`@`, `#`, `/`, `:`), codificalos para URL.
7. Usá una base llamada `geomine_campus_minero` en la URI. Ejemplo de estructura: `mongodb+srv://USUARIO:CLAVE@cluster...mongodb.net/geomine_campus_minero?retryWrites=true&w=majority`.

## 3. Ejecutar en Windows
1. Descomprimí el ZIP.
2. Abrí la carpeta `geomine-campus-minero` con VS Code.
3. Copiá `server/.env.example` y pegalo como `server/.env`.
4. Editá `server/.env`: pegá `MONGODB_URI`, cambiá `JWT_SECRET` por una clave larga aleatoria y completá `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` con tus propios datos.
5. Abrí una terminal en la carpeta raíz del proyecto y ejecutá:

```bash
npm install
npm run seed
npm run dev
```

6. Abrí `http://localhost:5173`. API: `http://localhost:4000/api/health`.
7. Iniciá sesión con el correo y contraseña definidos en `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

**Importante:** no compartas ni subas `server/.env` a GitHub. `.gitignore` ya lo excluye. Nunca pegues acá la URI real ni la contraseña de Atlas.

## 4. Despliegue en Render
El archivo `render.yaml` define dos servicios: API Node y frontend estático.
- API: cargá `MONGODB_URI`, `CLIENT_URL` (URL pública del frontend), `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. `JWT_SECRET` se genera en Render mediante `generateValue`.
- Frontend: `VITE_API_URL` debe ser la URL pública de la API terminada en `/api`.
- Ejecutá la precarga de materias una sola vez desde la raíz del proyecto o desde un entorno con acceso a Atlas: `npm run seed`.
- Si Render no permite completar el blueprint de una sola vez por la URL cruzada entre servicios, creá ambos servicios y luego actualizá `CLIENT_URL` y `VITE_API_URL` con las URLs públicas definitivas.

## 5. Carga de archivos
El backend acepta enlaces externos para recursos. También incluye carga directa de PDF, imágenes y videos (máximo 15 MB) mediante Cloudinary. Para activarla, completá `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en las variables del backend. Sin esas variables, el resto de la plataforma funciona y se pueden publicar enlaces.

## 6. Funcionalidades del backend
- Autenticación JWT, contraseñas con bcrypt y roles administrador/profesor/alumno.
- Gestión de usuarios y activación/desactivación de cuentas.
- Inscripción y baja de alumnos en materias.
- Asignación y baja de docentes en materias.
- Catálogo de materias y precarga idempotente de las 32 materias oficiales.
- Publicación, consulta y eliminación de recursos; carga opcional a Cloudinary.
- Trabajos prácticos, entregas, reentregas y corrección con nota y devolución.
- Notificaciones persistentes y eventos en tiempo real por Socket.IO.
- Endpoint de analítica de entregas y rendimiento agregado.
- Validación de roles, permisos por materia, CORS, Helmet, rate limiting y límites de carga.

## 7. Endpoints principales
- `GET /api/health`
- `POST /api/auth/login`, `GET /api/auth/me`
- `GET/POST /api/auth/users`, `PATCH /api/auth/users/:id/status`
- `POST /api/auth/users/:id/subjects`, `DELETE /api/auth/users/:id/subjects/:subjectId`
- `GET/POST /api/subjects`, `PATCH /api/subjects/:id`
- `POST /api/subjects/:id/teachers`, `DELETE /api/subjects/:id/teachers/:teacherId`
- `GET/POST /api/learning/resources`, `POST /api/learning/resources/upload`
- `GET/POST /api/learning/assignments`, `PATCH /api/learning/assignments/:id`
- `POST /api/learning/assignments/:id/submit`
- `GET /api/learning/assignments/:id/submissions`, `PATCH /api/learning/submissions/:id/grade`
- `GET /api/learning/analytics/overview`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`

## 8. Alcance actual y próximos módulos
Esta entrega es una base funcional de campus y backend, no un sistema institucional auditado ni un LMS terminado. El cliente ya incluye login, panel, materias, trabajos, notificaciones y alta de usuarios. Aún falta completar en la interfaz la administración visual de inscripciones, asignación docente, biblioteca de recursos y analítica; las APIs correspondientes están disponibles. Tampoco incluye todavía exámenes online con temporizador/banco de preguntas, libro de actas oficial, asistencia, recuperación de contraseña ni aplicación móvil. Antes de usar con datos académicos reales, realizar pruebas integrales, revisión de seguridad, backups y políticas de privacidad.
