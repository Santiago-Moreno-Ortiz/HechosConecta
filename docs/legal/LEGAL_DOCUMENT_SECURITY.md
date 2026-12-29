# Seguridad del centro legal

Autorización ADMIN tanto en página como en cada operación del servicio/API; escrituras comprueban Origin, tipo JSON, cuota y límite de cuerpo. Los accesos no autorizados reciben 401/403. Se usa Zod estricto y límites de tamaño; no se admiten atributos de estado inyectados. El contenido se muestra exclusivamente como texto React escapado, sin HTML arbitrario. No se ofrecen rutas públicas de borradores.

Las operaciones bloquean la fila del documento y comprueban número y estado observados (`expectedVersion` y `expectedStatus`); dos ediciones concurrentes de la misma versión no pueden sobrescribirse. PostgreSQL impide borrar versiones o modificar su contenido, procedencia, autor e identidad. Estados cerrados no admiten cambios por el trigger. Las operaciones permitidas escriben un evento en `AuditLog` dentro de la transacción, con actor, fecha, operación, identificador y versión, sin contenido legal.

La protección de base requiere que no se alteren los triggers ni se concedan privilegios excesivos a la aplicación. Aprobación/publicación no están habilitadas: el trigger de estado cerrado también debe revisarse al diseñar una publicación futura. No constituye certificación de seguridad ni aprobación legal. Antes del despliegue validar roles PostgreSQL, copias, retención y operación de incidentes.

## Actualización 12.3.1-B

La descripción anterior corresponde a la Fase 12.2. La migración posterior permite el paso controlado de una versión aprobada a publicada y añade mandatos, facultades selladas y decisiones inmutables. Las acciones jurídicas exigen facultades vigentes en el servidor y la consulta de participantes verifica la cadena histórica; la publicación real permanece sin habilitar hasta la incorporación institucional supervisada. Consulte [autorización institucional](INSTITUTIONAL_AUTHORIZATION.md) para conocer el límite de confianza del proceso inicial, la validación y los pendientes.
