# Persistencia

PostgreSQL 17 funciona en Compose con el servicio postgres, base hechos_conecta, rol local hechos_app y volumen hechos-conecta_postgres_data. La única publicación es 127.0.0.1:5433 hacia 5432. pg_isready comprueba que el servidor acepta conexiones. El endpoint de disponibilidad usa las credenciales de la aplicación y ejecuta SELECT 1.

La migración 202612140001_initial crea SiteSettings. La clave primaria entera y el CHECK id = 1 limitan la tabla a una fila. platformName, language y timeZone son textos obligatorios y slogan admite NULL. createdAt y updatedAt usan timestamptz(3) para representar instantes. La base genera la creación y Prisma mantiene la actualización. El contenedor utiliza UTC. La presentación prevista utiliza Europe/Madrid, incluidos los cambios de hora.

El seed hace upsert del identificador 1 con Hechos Conecta, es-ES y Europe/Madrid. Si ya existe, conserva incluso los cambios de personalización. Prisma registra las migraciones en _prisma_migrations. Aplicar cambios con migraciones revisadas y preservar el volumen. La imagen oficial crea el rol inicial con privilegios de inicialización del clúster. Esta configuración se limita a desarrollo. Antes de producción, separar propietario de migraciones y rol de ejecución con privilegios mínimos.

## Identidad implementada

202612150001_identity añade User (correo único normalizado, rol limitado con CHECK, banned y temporaryUntil), Account (credencial vinculada a User y unicidad de proveedor/cuenta) y Session (token único, usuario y vencimiento indexados). Verification tiene identificador único, valor y expiración. RateLimit persiste clave única, contador y marca temporal. AuditLog conserva evento, resultado, fecha UTC y referencias opcionales a actor y usuario afectado. Las cuentas y sesiones referencian User por clave foránea. La baja operativa conserva el usuario. La migración agrega tablas e índices sin modificar SiteSettings.

## Modelo conceptual pendiente

| Módulo futuro | Entidades y relaciones previstas |
| --- | --- |
| Formación | Curso ordena contenidos. Un contenido referencia un recurso multimedia o un proveedor autorizado. |
| Evaluación | Cuestionario asociado al contenido, con preguntas y opciones. El intento pertenece al usuario y conserva respuestas, versión y resultado. |
| Progreso | Vincular usuario y contenido con posición de reproducción y finalización. El historial agrega cursos, intentos y resultados de ese usuario. |
| Empleo | Vacante con descripción, estado y fechas de publicación, gestionada por un administrador. |
| Institución y medios | Ampliar SiteSettings y referenciar metadatos de recursos. Guardar los binarios fuera de PostgreSQL. |

Las fases correspondientes concretarán claves, índices, borrado y conservación antes de crear tablas.

## Gestión administrativa

La migración 202612160001_audit_metadata añade únicamente AuditLog.metadata (JSONB nullable). Permite auditar cantidad y filtros generales de una exportación. El último acceso se deriva del historial login.success mediante una agregación por subjectId. Los indicadores consultan banned y temporaryUntil de User. La búsqueda, ordenación y paginación se ejecutan en PostgreSQL. Se conservan los índices y las migraciones anteriores.

## Preferencia visual

La migración incremental `202612160002_theme` añade a `User` una columna `theme` de tipo `TEXT NOT NULL DEFAULT 'system'`. La restricción `User_theme_valid` admite únicamente `system`, `light` y `dark`. Las cuentas existentes empiezan en modo sistema. Cada escritura se limita al usuario de la sesión activa con contraseña personal. El tema de visitantes reside en una cookie local. [Sistema de diseño](DESIGN_SYSTEM.md)

## Identidad institucional

La migración `202612170001_institutional_customization` amplía `SiteSettings` con columnas tipadas, referencias a `InstitutionalAsset`, versión y editor, conservando la restricción de identificador 1. `InstitutionVersion` conserva una instantánea validada y los campos afectados de cada publicación. Las referencias de versiones anteriores se mantienen disponibles en el almacenamiento. Los campos JSON de enlaces e instantáneas siguen el contrato de aplicación. [Campos y almacenamiento](INSTITUTIONAL_CUSTOMIZATION.md)

## Multimedia

`202612180001_media_management` incorpora `MediaResource` y `MediaTrack`, con relaciones a portada, pistas y administrador. El UUID se usa como referencia del almacenamiento. Una reserva temporal protege las cargas; PostgreSQL conserva únicamente los metadatos. Los recursos permanecen privados y el archivado preserva filas y archivos. [Modelo y almacenamiento](MEDIA_MANAGEMENT.md)

## Formación

La migración incremental `202612190001_training` añade categorías, cursos, lecciones ordenadas y relaciones con documentos multimedia. Las claves foráneas restringen la eliminación de recursos referenciados. Los cambios administrativos de formación registran eventos en `AuditLog`; el historial individual de progreso queda fuera de esta fase. [Guía](TRAINING.md)

## Administración de empleo · Fase 9.1

La migración aditiva `202612220001_employment_offers` añade `EmploymentOffer` y los enums `EmploymentMode`, `EmploymentSchedule` y `EmploymentOfferStatus`. Cada fila guarda el contenido de la vacante, el enlace de postulación HTTPS, fechas UTC, estado y la cuenta administradora responsable. `deadline` es una fecha civil opcional. Índices de estado/fecha, modalidad/jornada y responsable sirven las consultas administrativas; la clave foránea conserva la relación con `User` y restringe su borrado. Las transiciones y ediciones se anotan en `AuditLog` con el identificador de oferta y el cambio de estado, sin copiar el contenido personal de la oferta. No hay candidaturas, CV ni cuentas de postulantes en esta fase. Las nueve migraciones anteriores permanecen intactas.
