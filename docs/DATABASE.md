# Persistencia

PostgreSQL 17 funciona en Compose con el servicio postgres, base hechos_conecta, rol local hechos_app y volumen hechos-conecta_postgres_data. La única publicación es 127.0.0.1:5433 hacia 5432. pg_isready comprueba que el servidor acepta conexiones. El endpoint de disponibilidad usa las credenciales de la aplicación y ejecuta SELECT 1.

La migración 202612140001_initial crea SiteSettings. La clave primaria entera y el CHECK id = 1 limitan la tabla a una fila. platformName, language y timeZone son textos obligatorios y slogan admite NULL. createdAt y updatedAt usan timestamptz(3) para representar instantes. La base genera la creación y Prisma mantiene la actualización. El contenedor utiliza UTC. La presentación prevista utiliza Europe/Madrid, incluidos los cambios de hora.

El seed hace upsert del identificador 1 con Hechos Conecta, es-ES y Europe/Madrid. Si ya existe, conserva incluso los cambios de personalización. Prisma registra las migraciones en _prisma_migrations. Aplicar cambios con migraciones revisadas y preservar el volumen. La imagen oficial crea el rol inicial con privilegios de inicialización del clúster. Esta configuración se limita a desarrollo. Antes de producción, separar propietario de migraciones y rol de ejecución con privilegios mínimos.

## Modelo conceptual pendiente

| Módulo futuro | Entidades y relaciones previstas |
| --- | --- |
| Identidad | Usuario, cuenta, sesión y verificación según la versión de Better Auth que se seleccione. ADMIN gestiona altas. Vincular activaciones individuales al usuario y a una caducidad. |
| Formación | Curso ordena contenidos. Un contenido referencia un recurso multimedia o un proveedor autorizado. |
| Evaluación | Cuestionario asociado al contenido, con preguntas y opciones. El intento pertenece al usuario y conserva respuestas, versión y resultado. |
| Progreso | Vincular usuario y contenido con posición de reproducción y finalización. El historial agrega cursos, intentos y resultados de ese usuario. |
| Empleo | Vacante con descripción, estado y fechas de publicación, gestionada por un administrador. |
| Institución y medios | Ampliar SiteSettings y referenciar metadatos de recursos. Guardar los binarios fuera de PostgreSQL. |
| Auditoría | Evento con actor, acción, recurso, fecha UTC y resultado. Definir retención y acceso antes de producción. |

Las fases correspondientes concretarán claves, índices, borrado y conservación antes de crear tablas.
