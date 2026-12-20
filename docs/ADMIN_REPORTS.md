# Informes administrativos · Fase 10.2

La ruta protegida `/admin/informes` permite consultar usuarios, formación, multimedia y empleo. La selección del informe y los filtros viajan como parámetros GET; PostgreSQL aplica condiciones, conteo y paginación antes de devolver una página de 25 filas. El botón **Descargar CSV** utiliza los mismos filtros, sin el número de página, y descarga como máximo 5000 filas.

## Informes y columnas

| Informe | Columnas | Filtros |
| --- | --- | --- |
| Usuarios | Identificador, nombre, correo, rol, estado y fecha de registro UTC. No incluye `Account`, hashes/contraseñas, sesiones, tokens ni campos temporales de autenticación. | Búsqueda por nombre/correo, rol, activa/desactivada y fechas de registro desde/hasta (días UTC, inclusivos). |
| Formación | Curso, categoría, estado, número de lecciones, participantes distintos con progreso y lecciones con finalización persistida. | Búsqueda por título y estado de publicación. |
| Multimedia | Nombre, tipo, bytes del archivo original, estado y fecha de alta UTC. La cifra no incluye la vista previa. | Búsqueda por nombre, tipo, estado y fechas de alta desde/hasta (días UTC, inclusivos). No se exportan rutas ni IDs de almacenamiento. |
| Empleo | Puesto, empresa, ubicación, modalidad, jornada, estado, fecha de publicación UTC, fecha límite civil y vigencia. | Búsqueda por puesto/empresa/ubicación, estado, modalidad, jornada y vigentes/vencidas. |

El recuento de participantes de formación usa cuentas `user` distintas con filas persistidas en `LessonProgress`; no cuenta administradores. Las lecciones finalizadas se cuentan una vez por curso y lección si algún participante tiene `completedAt`. No equivale a completar o aprobar un curso. Una oferta publicada puede estar vencida; ambos datos aparecen por separado. La apertura de un cuestionario externo no se infiere ni se incluye como respuesta o aprobación.

## API, CSV y límites

`GET /api/admin/informes?type=users|training|media|employment&...&format=csv` genera el adjunto correspondiente. Los filtros se validan con Zod y se aplican en PostgreSQL. La página presenta 25 filas; los parámetros de página se acotan a 100 000. CSV se limita a 5000 filas y 20 MiB; si supera cualquiera de los límites se devuelve un error que pide reducir los filtros. La ruta limita las exportaciones exitosas a 12 por administrador y minuto.

El archivo usa UTF-8 con BOM, delimitador punto y coma, encabezados en español, campos entrecomillados, comillas dobles escapadas y CRLF. Los valores que podrían iniciar fórmulas (`=`, `+`, `-`, `@` y variantes) reciben un apóstrofo preventivo antes de entrecomillarse. Las fechas de instantes se expresan como ISO-8601 UTC y la fecha límite de empleo como `YYYY-MM-DD`. Los metadatos de respuesta incluyen `attachment`, `no-store` y `nosniff`.

Cada exportación satisfactoria crea `reports.exported` en `AuditLog` con administrador, tipo, cantidad y filtros no textuales. No se copia contenido, emails ni términos de búsqueda a auditoría y no se registran filas CSV en logs.

## Seguridad y privacidad

Tanto la página como la descarga comprueban en servidor sesión vigente, cuenta activa, contraseña personal y rol administrador. No hay endpoint de lectura para participantes. La transacción usa `RepeatableRead` para mantener recuento, resultados y auditoría consistentes. Las respuestas no incluyen campos de credenciales. Los CSV de usuarios contienen datos personales y deben conservarse según los procedimientos aprobados de la asociación; la aplicación no los registra ni los envía a servicios externos.

La compatibilidad Excel se basa en BOM UTF-8, separador `;`, encabezados y quoting compatible; la suite inspecciona bytes, delimitadores y caracteres. No se afirma haber abierto el archivo en una instalación de Microsoft Excel.

## Validación

Las pruebas usan PostgreSQL aislado y datos ficticios. Cubren los cuatro informes, filtros y exportación coincidentes, paginación, autorización, fórmulas, bytes CSV, exportación vacía, límite de filas, auditoría y descarga mediante Chrome en temas claro/oscuro y 375/1440 px. Ver matriz [Fase 10.2](FASE_10_2_ACEPTACION.md).

En el cierre de Fase 10 se volvió a verificar el boundary de error de `/admin` con un fallo inducido en PostgreSQL efímero; el contenido visible fue genérico y, tras restaurar la tabla, la vista se recuperó por recarga. La simulación no detuvo ni modificó la base habitual.
