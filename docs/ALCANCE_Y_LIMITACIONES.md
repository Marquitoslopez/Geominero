# Alcance de esta entrega

Esta versión es una base funcional inicial (MVP) nueva, con autenticación, autorización por roles, gestión de usuarios, materias, publicación de recursos mediante URL, trabajos prácticos, entregas de texto/enlace, corrección y notificaciones persistidas.

## Funciones que requieren una siguiente iteración antes de uso institucional
- Subida directa de archivos con almacenamiento Cloudinary/S3 y políticas de acceso privado.
- Motor completo de exámenes online (banco de preguntas, intentos, temporizador y corrección).
- Libro de calificaciones y analítica longitudinal.
- Calendario académico y push notifications.
- Interfaz de asignación de alumnos a materias/comisiones. En esta versión, la inscripción se administra mediante el campo `subjects` del usuario en base de datos o una ampliación administrativa.
- Pruebas automatizadas unitarias, integración y carga.

No presentar estos módulos pendientes como ya implementados. Para producción institucional se requiere configurar HTTPS, políticas de privacidad, copias de seguridad, proveedor de archivos y revisión de seguridad.
