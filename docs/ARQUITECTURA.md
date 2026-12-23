# Arquitectura de GeoMine Campus Minero

## Componentes
- `client`: React + Vite, interfaz de administración, profesores y alumnos.
- `server`: API REST Node.js + Express, autenticación JWT, autorización por roles y Socket.IO.
- MongoDB Atlas: persistencia de usuarios, materias, actividades, entregas y notificaciones.
- Almacenamiento de archivos: Cloudinary u otro proveedor compatible. La primera versión permite registrar URLs de recursos; no se debe usar disco efímero de Render para documentos permanentes.

## Roles
- `admin`: administración de usuarios y materias.
- `teacher`: consulta materias asignadas, publica recursos y trabajos.
- `student`: consulta materias inscriptas, ve actividades y entrega trabajos.

## Materias
La precarga inicial incorpora 32 materias oficiales de la Tecnicatura Superior en Prospección y Exploración Minera.
