# Panel administrativo e indicadores · Fase 10.1

La ruta `/admin` muestra un resumen servidor de PostgreSQL. `pageUser("admin")` verifica sesión, cuenta activa, contraseña inicial cambiada y rol antes de consultar. La función de agregación recibe la cuenta autorizada y vuelve a exigir rol `admin`. No hay endpoint público de métricas ni se envían correos, IDs o filas privadas al navegador.

## Definiciones

| Área e indicador | Criterio de cálculo |
| --- | --- |
| Usuarios registrados | Conteo de todas las filas de `User`, incluidos participantes y administradores. No cuenta sesiones activas ni personas conectadas simultáneamente. |
| Cuentas activas | Filas con `banned = false`. Una contraseña temporal pendiente se mantiene separada del estado de desactivación y no cambia este conteo. |
| Cuentas desactivadas | Filas con `banned = true`. |
| Altas últimos 30 días | Filas con `createdAt >= ahora UTC - 30 días`; incluye cualquier rol. |
| Cursos totales/publicados/borrador/archivados | Conteos de `Course` agrupados por `status`. Publicación es estado editorial, no participación. |
| Participantes con progreso | `COUNT(DISTINCT User.id)` unido a `LessonProgress`, restringido a `User.role = 'user'`. Cualquier progreso histórico cuenta, también si el curso está archivado. No significa curso completado. |
| Lecciones completadas | Cantidad de filas de progreso de participantes con `completedAt IS NOT NULL`. Una fila representa un contenido completado. No registra si se contestó o aprobó un cuestionario interno. |
| Recursos multimedia totales | Conteo de todos los `MediaResource`, sin ocultar en proceso o fallidos. |
| Recursos disponibles | `status = READY`, sean locales o externos. Disponible no quiere decir que se use en un curso. |
| Recursos archivados | `status = ARCHIVED`; se conservan las filas. |
| Almacenamiento local | Suma de `bytes + previewBytes` para origen `LOCAL` en estados `READY` o `ARCHIVED`. No suma referencias externas ni reservas/archivos transitorios de carga; es el total de medios persistentes representado en metadatos, no una medición del filesystem del sistema operativo. |
| Ofertas totales/publicadas/borrador/archivadas | Conteos de `EmploymentOffer` agrupados por `status`. |
| Publicadas vigentes | Publicadas menos publicadas vencidas. Una oferta sin fecha límite es vigente. |
| Publicadas con plazo vencido | `status = PUBLISHED AND deadline < fecha civil actual de Europe/Madrid`. El estado sigue siendo publicada, aunque el plazo haya vencido; por eso se muestran ambas cifras. |

Abrir un enlace externo de empleo no se rastrea y no cuenta como candidatura. El tablero no muestra aprobaciones de empleo, cuestionarios respondidos ni actividad en tiempo real.

## Consultas y privacidad

Se usan `COUNT`/`FILTER`, `GROUP BY status` y una suma con enteros de 64 bits para almacenamiento. El progreso usa agregación SQL (`COUNT DISTINCT` y filtro por `completedAt`) unido a la tabla de cuentas participantes. No se cargan listados. Las siete consultas agregadas corren en paralelo fuera de una transacción interactiva. Las respuestas se convierten en conteos/números y no contienen emails, nombres, IDs de usuarios, recursos o ofertas.

No se cambia el esquema ni se crean migraciones. Los indicadores leen los modelos existentes de `User`, `Course`, `LessonProgress`, `MediaResource` y `EmploymentOffer`.

## Interfaz

Las tarjetas se organizan por Usuarios, Formación, Multimedia y Empleo, seguidas de accesos directos y una sección de sesión con enlaces a inicio, cambio de contraseña y cierre de sesión. El layout administrativo conserva la identidad, la navegación, un único control de tema y el pie institucional. El texto junto a cada cifra declara su alcance. Los valores cero se muestran como cero y las áreas vacías tienen un mensaje de estado; se incluyen límites de error/reintento y estado de carga. Claro/oscuro usan tokens del sistema, con rejilla adaptativa.

La auditoría automática axe complementa, pero no reemplaza, una comprobación manual completa con lectores de pantalla y otras tecnologías de asistencia.

## Estado de error y recuperación

En una base PostgreSQL efímera de integración se renombró temporalmente `Course` para provocar un fallo de una consulta agregada. En Chrome, un administrador autenticado vio únicamente el mensaje «No se pudieron consultar los indicadores. Vuelve a intentarlo.»; el cuerpo no expuso códigos Prisma, SQL, URL de base ni nombres internos. Se restauró la tabla, Prisma volvió a consultar la base y una recarga completa recuperó los indicadores. La prueba no detuvo ni modificó la base habitual. El control «Reintentar» está presente; la recuperación automatizada observada se verificó tras recargar, no se declara que el botón haya recuperado por sí solo este fallo de renderizado servidor.
