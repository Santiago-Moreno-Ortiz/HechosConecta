# Formación

En **Administración → Formación** se crean categorías y cursos. Un curso comienza como borrador: indica título, dirección única, resumen, descripción, objetivos opcionales, categoría y portada de la biblioteca. Añade lecciones con vídeo y documentos PDF disponibles; los controles de subir y bajar cambian su orden. La vista previa administrativa permite revisar el resultado antes de publicar. Para publicar se necesita al menos una lección y cada lección debe tener un vídeo o documento. Desmarcar «Activa» archiva una categoría sin borrar sus cursos. Un curso publicado puede regresar a borrador para editarlo o archivarse; los cursos archivados se conservan.

El participante accede a `/formacion` y abre los cursos publicados. El catálogo permite buscar por título o resumen, filtrar por categoría, ordenar por fecha o título y recorrer páginas de nueve cursos; la consulta y los filtros se aplican en el servidor. Cada curso muestra sus objetivos, lecciones, vídeo y documentos. Las portadas, vídeos locales, subtítulos asociados y PDF se sirven únicamente a cuentas activas que hayan cambiado su contraseña y cuando el recurso esté asociado a un curso publicado. Los administradores conservan acceso a la biblioteca y a las vistas previas. Los vídeos externos se reproducen con el reproductor y la política de proveedores de la biblioteca.

Las operaciones administrativas comprueban sesión, rol y origen en el servidor y registran eventos `training.*` en la auditoría. La biblioteca impide archivar un vídeo, portada o documento referenciado por un curso. Para retirar una asociación se edita el borrador correspondiente; no se elimina el archivo. Las acciones de curso y multimedia comparten un bloqueo transaccional para evitar carreras en las asociaciones.

Las migraciones existentes se aplican con `npm run db:migrate`. Las rutas principales son `/admin/formacion`, `/admin/formacion/{id}`, `/formacion` y `/formacion/{slug}`. La API administrativa utiliza `/api/admin/formacion`; la entrega de archivos continúa en `/api/media/{id}`. No se implementa progreso individual ni cuestionarios en esta fase.

Los [criterios de aceptación de la fase](FASE_7_ACEPTACION.md) y el [estado de desarrollo](DEVELOPMENT_STATUS.md) recogen el alcance y las verificaciones.

## Continuidad de vídeo externo · 12.3.3-A

Las referencias anteriores a reproducción externa describen el comportamiento previo al bloqueo de privacidad. YouTube y Vimeo siguen sin cargarse. El panel identifica lecciones afectadas y ofrece un informe administrativo; la publicación desde borrador no admite lecciones que dependan de vídeo externo bloqueado, aunque tengan documentos asociados cuya equivalencia no ha sido verificada. No se modifican cursos ya publicados. Véase [continuidad y límites](legal/EXTERNAL_MEDIA_CONTINUITY.md).
