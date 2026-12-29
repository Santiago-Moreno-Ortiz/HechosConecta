# Estado de desarrollo

## Fase 12.3.1 · portal de privacidad parcial

Se incorpora `/cuenta/privacidad` con información general y contacto institucional. La consulta de documentos permanece cerrada hasta que exista autorización institucional verificable: un estado PUBLISHED no acredita por sí solo la facultad de publicación. La migración legal sigue pendiente en la base habitual. Ver [aceptación](legal/PHASE_12_3_1_ACCEPTANCE.md).

## Fase 12.2 · centro legal

Centro administrativo de borradores y versiones implementado; aprobación y publicación permanecen bloqueadas por falta de autorización institucional verificable. En Node 24 se aprobaron 102 unitarias, 90 integraciones (10 recorridos de navegador), TypeScript, ESLint, Prisma y build. El esquema aditivo se verificó en bases aisladas y no se ha aplicado a la base habitual. Ver [aceptación](legal/PHASE_12_2_ACCEPTANCE.md) y [flujo](legal/LEGAL_PUBLICATION_WORKFLOW.md).

## Fase 12.1.3 · panel recuperado y validación técnica

Se integraron de nuevo los indicadores reales de la Fase 10.1 en el layout institucional, conservando las acciones de sesión; se eliminaron duplicados estructurales y se corrigieron transiciones que reducían temporalmente el contraste. Node 24: TypeScript, ESLint, Prisma y build aprobados; 100 unitarias y 86 integraciones aprobadas, con nueve recorridos Chrome. La suite integral se ejecutó antes de dos cambios equivalentes de importación; los grupos funcional y de error del panel se repitieron después con éxito. Ver [evidencia y límites](legal/PHASE_12_1_ACCEPTANCE.md). Aprobación jurídica e infraestructura productiva siguen pendientes.

## Fase 12.1.2 · integración aislada con fallos pendientes

Node 24: build, TypeScript, ESLint y Prisma aprobados; 98 unitarias aprobadas. Suite integral con PostgreSQL y Mailpit aislados: 80 pruebas aprobadas y 6 fallidas, incluidas cuatro visuales. El panel local actual sustituyó indicadores por la versión anterior y no está aclarada la intención; se conserva el cambio y no se da por cerrado el criterio. Ver [aceptación y detalle](legal/PHASE_12_1_ACCEPTANCE.md). Aprobación jurídica pendiente.

## Fase 12.1.1 · cierre técnico parcial

Con Node 24.24.0 en `/tmp` y un entorno que permite captura de procesos se aprobó el build Webpack con TypeScript, lint, Prisma y 95 pruebas unitarias. La integración de cabeceras y migración incremental pasó en PostgreSQL dedicado; la suite integral sigue pendiente por sus borrados de prueba y el uso compartido de Mailpit. No se han eliminado bases ni datos. Ver [matriz de aceptación](legal/PHASE_12_1_ACCEPTANCE.md). Documentación legal sin aprobación institucional.

## Fase 11.1 · Auditoría de seguridad del MVP

Se revisaron identidad y sesiones, autorizaciones, multimedia, formación e historial, ofertas, informes/CSV, configuración local, Docker, dependencias, cabeceras, secretos y errores. La inspección HTTP detectó que páginas carecían de cabeceras generales contra encuadre, sniffing MIME y envío amplio de referente, y exponían `X-Powered-By`. Se añadieron cabeceras globales compatibles con el reproductor; CSP bloquea framing, objetos, bases y formularios externos, sin restringir `script-src` hasta diseñar nonces compatibles con Next. Pruebas HTTP cubren una página, sondas y endpoint de medios.

| Comprobación | Resultado |
| --- | --- |
| Unitarias | 94 aprobadas. |
| Integración HTTP | 71 aprobadas en PostgreSQL aislado, nueve casos de navegador omitidos en modo no visual. Incluye autenticación, roles, origen, revocación, contexto multimedia, uploads, Range, historial, ofertas, CSV, cabeceras y persistencia. |
| Prisma | Esquema válido; diez migraciones aplicadas en DB aislada. Sin cambios de esquema ni migraciones nuevas. |
| TypeScript / ESLint / Webpack | Correctos. |
| npm audit | Cero vulnerabilidades conocidas el 20-12-2026. |
| Secretos locales | `.env` modo 600, ignorado y no versionado. Comparación local de valores no vacíos con el proyecto y artefactos compilados: ninguna coincidencia; los valores no se mostraron. |

Pendientes antes de producción: TLS/HSTS en proxy, MFA de ADMIN, SMTP institucional, límites de acceso/retención de logs y copias, revisión manual con tecnologías de asistencia y evaluación de carga. No se declara que la aplicación esté libre de vulnerabilidades. Ver [Auditoría](SECURITY_AUDIT.md) y [matriz](FASE_11_1_ACEPTACION.md).

## Fase 9.3 · integración y validación final del portal de empleo

Se verificó en Chrome el ciclo unido con cuentas aisladas de ADMIN y participante: el participante encuentra una oferta cuando se publica, abre el detalle y deja de ver el resultado tras retirar o archivar. La confirmación de retirada se completó con Tab y Enter; el foco inicial del participante cae en el enlace para saltar al contenido. Los formularios, estados de guardado y diálogos se observaron con sus etiquetas/mensajes. El destino externo fue simulado. No se modificaron ofertas ni configuraciones habituales y no se incorporó migración.

La repetición final pasó `npm test` (85), la integración completa (67 aprobadas; 6 escenarios Chrome ajenos al grupo omitidos en modo no visual), seis pruebas de persistencia tras reinicio y el grupo F Chrome (6/6). Chrome ejecutó 12 auditorías axe sin incidencias (cuatro administrativas y ocho catálogo/detalle a 375/1440 px en claro/oscuro). Prisma, TypeScript, ESLint y build Webpack pasaron. `git diff --check` también pasó. La matriz y los límites están en [FASE_9_CIERRE.md](FASE_9_CIERRE.md).

## Fase 9.2 · portal de empleo para participantes

Se añadieron `/empleo` y `/empleo/{uuid}` para participantes autenticados, búsqueda y filtros desde PostgreSQL, orden por fecha y paginación de 12 filas. El catálogo y detalle solo seleccionan ofertas publicadas y vigentes; el detalle presenta los datos guardados y abre la URL HTTPS en pestaña nueva con `noopener noreferrer` y sin referer. La interfaz advierte que el participante sale del portal, que no se enviarán sus datos y que abrir el enlace no se registra como candidatura. Se añadió Empleo a la navegación existente. No fue necesaria una migración: se reutiliza `EmploymentOffer` de la Fase 9.1 y se conservan las diez migraciones.

En esta revisión, `npm test` pasó 85 pruebas unitarias. La integración específica F aplicó las 10 migraciones en una base aislada y pasó 6 pruebas: permisos, catálogo publicado/vigente, búsqueda por puesto/organización/ubicación, filtros, orden, paginación, detalle, protección de datos no públicos y dos recorridos Chrome (administración en regresión y portal del participante). Chrome verificó sesión, navegación, filtros, postulación simulada, 375/1440 px, claro/oscuro y 8 auditorías axe del portal sin incidencias. Se probó enlace con un dominio ficticio interceptado; proveedores reales no se invocaron. En la validación final también pasaron TypeScript, ESLint, `prisma validate`, build Webpack y `git diff --check`. La suite integral aprobó 67 pruebas de integración, omitió seis escenarios de Chrome de otros grupos por no usar modo visual y pasó las seis comprobaciones de persistencia tras reinicio; el grupo F visual separado pasó sus 6/6 pruebas.

## Fase 9.1 · Administración de ofertas laborales

Trabajo en `feat/employment-portal` sobre el cierre de Fase 8. Se añadieron una migración Prisma aditiva, un modelo `EmploymentOffer`, servicios y API administrativa, navegación y una interfaz para crear, guardar borradores, previsualizar, publicar, editar, retirar y archivar ofertas. La búsqueda, filtros y paginación ocurren en PostgreSQL. Solo se acepta un enlace HTTPS sin credenciales; el servidor no lo solicita. La postulación sigue siendo externa. No se implementan catálogo público, CV, candidaturas ni seguimiento de personas.

La validación específica está en [FASE_9_1_ACEPTACION.md](FASE_9_1_ACEPTACION.md). Prisma aplicó las diez migraciones en PostgreSQL temporal y también se aplicó `202612220001_employment_offers` a la base local que tenía las nueve previas; después, `prisma migrate status` informó esquema actualizado. Una prueba independiente aplicó la décima sobre las primeras nueve y comparó sin cambios las filas previas de `SiteSettings`, `User` y `AuditLog`. Pasaron las pruebas unitarias, HTTP de ofertas, concurrencia, autorización, filtros, orden y paginación, y recuperación de oferta/auditoría después de reiniciar Next. Chrome completó el ciclo crear→borrador→previsualizar→publicar→editar→retirar→archivar a 375/1440 px, claro/oscuro, con cuatro auditorías axe sin incidencias. La suite completa de integración de regresión también pasó. Los conteos exactos están en la matriz. No se hizo commit ni push.

## Fase 8 MVP · alcance aprobado y evidencia

El MVP de Formación permite crear y editar cursos y lecciones, elegir videos de la biblioteca, guardar un enlace HTTPS opcional por lección, personalizar el nombre del botón y mostrar una previsualización. El participante reproduce el video dentro del portal y abre el cuestionario externo en otra pestaña. El enlace no depende del 95 % de reproducción. Abrirlo no acredita entrega ni aprobación y no se guardan respuestas ni notas del proveedor. `/historial` presenta únicamente actividad propia, progreso persistente y continuación cuando el recurso sigue autorizado.

La evidencia de implementación acumulada reporta 74 pruebas unitarias, 62 integraciones y 63 auditorías axe. En esta revisión se ejecutaron grupos de integración aislados A–E: A 30, B 29, C 7, D 17 y E 21 pruebas aprobadas (una prueba de biblioteca omitida intencionalmente en E). A y B comparten el recorrido de identidad; no se deben sumar como casos únicos. Chrome verificó la identidad final, el botón del preset, vistas previas, publicación/relectura, multimedia, formación, inicio e historial. El reproductor externo y los enlaces de cuestionario se simularon; no se verificaron proveedores reales. Prisma tiene nueve migraciones aplicadas.

El preset de Personalización aplica al borrador la paleta azul del isotipo: `#69B2E6`, `#17628F` y `#EAF5FC`. Chrome comprobó los valores, la vista previa en ambos temas, escritorio/móvil, publicación y persistencia al recargar en una base y almacenamiento aislados. La personalización publicada habitual no se modificó. El isotipo claro usa el PNG original y el oscuro un derivado con el mismo tamaño y transparencia, disco azul oscuro y llama blanca; ambos se comprobaron en Chrome sin deformación.

En la ejecución registrada pasaron Prisma, TypeScript, ESLint y build Webpack. La migración de enlaces es aditiva. Los resultados históricos detallados de la Fase 7, las subfases técnicas 8.1–8.3A y sus limitaciones permanecen más abajo y en [la matriz MVP](FASE_8_ACEPTACION.md).

El sistema interno de cuestionarios, intentos y calificación se conserva en la base y el código como trabajo de una versión 2. Su existencia técnica no significa que el MVP incluya un editor, flujo completo de participante o revisión administrativa. No se eliminaron datos ni migraciones, y no se hicieron commits, push o merges.

## Progreso multimedia · evidencia técnica previa

La subfase 8.2B incorpora eventos de proveedores, almacenamiento de información no verificada y cola de intervalos confirmados. YouTube y Vimeo mantienen bloqueada la evaluación porque el servidor no verifica su duración independientemente. Pasaron 64 unitarias y 61 integraciones, con 63 auditorías axe de regresión. Chrome reprodujo un MP4 sintético y utilizó proveedores simulados, incluidos eventos de YouTube, eventos y error de Vimeo. Las pruebas también cubrieron reintento simulado de 200 intervalos, solicitudes concurrentes de fragmentos diferentes y persistencia del progreso tras reiniciar. No se probó la conexión con proveedores reales ni dos pestañas reales simultáneas. TypeScript, ESLint, Prisma y build Webpack pasaron. Los intentos estaban pendientes en esa validación y ahora se documentan en la subfase 8.3A. [Progreso y límites](LEARNING_PROGRESS.md).

## Fase 8.1 · evidencia histórica del desarrollo interno anterior

La subfase 8.1 incorpora persistencia y API administrativa de cuestionarios, sin interfaces ni operaciones de participantes. La migración incremental `202612200001_assessments` se aplicó en la base local: ocho migraciones y ninguna pendiente. En una base aislada se verificó que seis tablas anteriores conservaron sus filas tras aplicar la migración. Pasaron 58 unitarias y 57 pruebas de integración, incluyendo 63 auditorías axe de regresión y una comprobación de versiones tras reiniciar. Prisma validate y generate, TypeScript, ESLint y build Webpack finalizaron correctamente. [API y límites](ASSESSMENTS.md) · [matriz provisional](FASE_8_ACEPTACION.md).

## Histórico de fase 1

Fase 1 validada en Fedora Linux 44 KDE, x86_64. El repositorio inicial estaba vacío, en main y sin commits. Los puertos 3000 y 5433 estaban disponibles. Git 2.56.1, Docker Engine 29.10.2 y Compose 5.8.1. No se realizó ningún commit ni publicación.

## Versiones verificadas

Node 24.24.0 temporal y npm 10.9.8. Next.js 16.5.1, React y React DOM 19.3.1, TypeScript 5.9.3, Tailwind y su plugin PostCSS 4.3.5, PostCSS 8.5.35, Prisma CLI/cliente/adaptador 7.10.1, PostgreSQL 17.12, Zod 4.6.7, ESLint 9.39.5, eslint-config-next 16.5.1 y Vitest 5.1.2. dotenv 18.0.10, tsx 4.23.16, tipos de Node 24.19.5, React 19.3.4 y React DOM 19.3.0. Versiones del árbol completo en package-lock.json.

## Verificaciones ejecutadas

| Comprobación | Resultado observado |
| --- | --- |
| Instalación limpia | npm ci completado con Node 24.24.0 usando el lockfile. npm audit devolvió 0 vulnerabilidades conocidas. |
| Compose | docker compose config -q terminó correctamente. |
| Arranque de PostgreSQL | Servicio postgres iniciado, volumen hechos-conecta_postgres_data creado. |
| Salud y enlace | Contenedor healthy en 127.0.0.1:5433 → 5432. Motor PostgreSQL 17.12. |
| Esquema | prisma validate aceptó el esquema. |
| Cliente | prisma generate generó el cliente 7.10.1. |
| Migración | 202612140001_initial aplicada. La segunda ejecución indicó cero pendientes. |
| Seed idempotente | Ejecutado repetidamente. Una lectura SQL antes y después confirmó la igualdad de la fila completa, incluidas ambas fechas. |
| Lectura de configuración | id 1, Hechos Conecta, eslogan nulo, es-ES y Europe/Madrid recuperados de PostgreSQL. |
| Tipos | Generación de tipos de rutas y tsc --noEmit completados. |
| ESLint | Finalizó sin diagnósticos con --max-warnings 0. |
| Unitarias | Vitest pasó 3 de 3, cubriendo vida, conexión disponible y fallo. |
| Integración | Vitest pasó 1 de 1 usando SELECT 1 y leyendo la única fila de SiteSettings con Prisma. |
| Producción | next build completado con destino de base inaccesible. Portada estática y ambas rutas API dinámicas. |
| Ejecución real | next start sirvió la portada en 127.0.0.1:3000 con HTTP 200, idioma es-ES, nombre y aviso de desarrollo. |
| Sondas con base disponible | /api/health devolvió 200 ok y /api/ready devolvió 200 ready. |
| Caída controlada | Con el contenedor detenido, readiness devolvió 503 unavailable y salud 200 ok. Se verificaron los cuerpos JSON exactos y Cache-Control no-store. |
| Recuperación | Mismo volumen y contenedor. Tras volver al estado healthy, readiness devolvió 200 ready. |
| Git | Se confirmó la exclusión de .env, secretos de ejemplo, salidas y módulos. La contraseña local no apareció en el contenido candidato a Git. Plantilla, migración y lockfile disponibles para el primer commit autorizado. |

## Incidencias resueltas y límites

- La sesión no heredaba el grupo docker ya asignado. sg docker permitió operar el motor sin cambiar permisos del equipo.
- Node del sistema es 22.23.1. El lanzador npm de Fedora también usa Node 22 en su primera línea. La instalación limpia y las comprobaciones definitivas se ejecutaron con Node 24 invocando explícitamente la CLI de npm.
- Prisma necesitó acceso al servidor oficial de binarios durante la preparación. El primer intento restringido falló por DNS. La descarga autorizada permitió validar y migrar.
- El primer audit señaló un aviso alto en Effect, transitivo de @prisma/config. Se fijó Effect 3.22.6 en ese paquete y se verificaron de nuevo instalación, CLI y auditoría.
- npm marca ESLint 9 como fuera de soporte. La rama instalada satisface la compatibilidad declarada por eslint-plugin-react incluido en la configuración Next. Revisar al actualizar esta última.
- El arranque y los ensayos son locales. Capacidad concurrente, accesibilidad integral, despliegue, identidad visual, presupuesto y validación legal están pendientes. Los módulos de producto y la fase 2 siguen pendientes.

## Fase 2 validada en desarrollo

Rama feat/authentication sobre 377bb1a. Migración incremental 202612150001_identity aplicada y cero pendientes. La lectura final de desarrollo devolvió la configuración institucional inicial y cero cuentas. Las cuentas usadas durante las pruebas están en bases separadas.

- Línea base de fase 1: tres unitarias y una integración correctas.
- npm ci con Node 24 completado. npm audit devolvió cero avisos tras reintentar un fallo de DNS.
- Prisma validate y generate correctos. TypeScript estricto, ESLint sin advertencias y build de producción correctos. El build utilizó una base inaccesible y secreto de autenticación vacío.
- Once pruebas unitarias y veintiuna de integración correctas. Los nombres de tests/identity.test.ts identifican cada uno de los 36 casos solicitados. Incluyen concurrencia de bootstrap y de consumo de token, rollback ante fallo SMTP y formularios públicos. Las pruebas HTTP usaron next start y una base nueva con correo exclusivo de prueba.
- Verificados en un pseudoterminal los dos comandos de alta, incluida entrada administrativa oculta. Un primer intento del ensayo externo no localizó tsx; se repitió con los ejecutables locales en PATH.
- Login, salud y readiness devolvieron 200 en el servidor local. La API administrativa devolvió 401 sin sesión. PostgreSQL y Mailpit saludables.
- Pendientes de despliegue: correo institucional, MFA administrativa, retención aprobada y validación de privacidad. Las pruebas de esta fase no incluyen una auditoría integral de accesibilidad ni de carga.

## Fase 3 · Gestión administrativa de usuarios

Rama feat/user-management creada desde cdb6b4b. La línea base pasó 11 pruebas unitarias y 21 de integración. Migración aditiva 202612160001_audit_metadata aplicada; tres migraciones en total y cero pendientes. Se compararon huellas de todas las filas de User y SiteSettings en desarrollo inmediatamente antes y después de la migración: coincidieron.

| Validación | Resultado observado |
| --- | --- |
| Instalación reproducible y auditoría | npm ci correcto; npm audit informó de cero avisos con csv-parse 7.0.3. La primera versión evaluada tenía un aviso moderado y se sustituyó. |
| Prisma, TypeScript, ESLint y build | Esquema válido, cliente generado, comprobación estricta y compilación de producción correctas. ESLint sin advertencias. |
| Unitarias | 25/25. Incluyen la base anterior, ambos delimitadores, BOM, comillas escapadas, multilinea, límites, estructura y protección de celdas. |
| Integración | 26/26 en base nueva. Las 21 pruebas anteriores y los cinco escenarios de gestión finalizaron correctamente. |
| Permisos y altas | Listado ADMIN, rechazo anónimo y USER, alta individual, normalización, datos inválidos, duplicados, roles y caché verificados. |
| Ciclo de cuenta | Edición, conflicto de correo, rotación, prueba de contraseña administrativa, baja, reactivación y revocación verificadas; modificación administrativa y borrado rechazados. |
| Importación | Plantilla descargada; vista previa sin altas; confirmaciones simultáneas del mismo archivo produjeron una sola alta válida y resultados por registro. |
| Consulta con 400 participantes adicionales | Dos páginas sin solapamiento en el caso probado, búsqueda por nombre y correo, filtros, suma de categorías y CSV filtrado de 400 participantes más encabezado. |
| Chrome | Se abrió el panel autenticado en 1280 y 390 píxeles, se cargaron veinte filas, se comprobó ausencia de desbordamiento de página, apertura del diálogo de alta y foco interior. Se inspeccionaron las capturas de ambas anchuras. |
| Servicio local | Panel sin sesión 307, API administrativa sin sesión 401, salud y disponibilidad 200. |

Alcance de las comprobaciones: prueba funcional local con datos ficticios. Quedan para fases posteriores las mediciones de carga y la auditoría integral de accesibilidad. Los participantes importados quedan pendientes de activación individual; las invitaciones masivas por correo no están implementadas.

## Fase 4 · Sistema de diseño y experiencia de usuario

Trabajo local en `feat/design-system` sobre `4f32f5b`. Antes de los cambios finales se ejecutaron 25 pruebas unitarias y 27 de integración sobre el árbol de partida, que ya incluía una primera implementación del tema.

| Validación | Resultado observado |
| --- | --- |
| Instalación y auditoría | `npm ci` completado con Node 24.24.0 y npm 10.9.8. `npm audit` informó de cero vulnerabilidades. Se conservaron las versiones de las fases anteriores. |
| Prisma y PostgreSQL | Esquema válido y cliente Prisma 7.10.1 generado. Migración `202612160002_theme` aplicada en PostgreSQL 17.12 de desarrollo y en bases aisladas de pruebas. Cuatro migraciones y cero pendientes en desarrollo. Las huellas de las tres filas de `User` (excluida la nueva columna) y de `SiteSettings` coincidieron antes y después. |
| TypeScript, ESLint y Git | Tipos de rutas y comprobación estricta correctos. ESLint terminó con cero advertencias. `git diff --check` correcto. |
| Producción local | El build con Webpack terminó y se ejecutó con `next start`. Turbopack falló al abrir su puerto interno para PostCSS en este entorno. Portada y login devolvieron 200, las rutas privadas redirigieron al login sin sesión y la API administrativa devolvió 401. Ambas sondas devolvieron 200 con `Cache-Control: no-store`. |
| Unitarias e integración | 25/25 unitarias y 28/28 de integración. Se verificaron persistencia y titularidad del tema, rechazo de valores inválidos y origen ajeno, protección de sesión temporal, permisos administrativos, recuperación, revocación, bloqueo del registro y operaciones de gestión y CSV. |
| Navegador y responsive | Google Chrome 158 con Playwright Core. Ocho páginas sin desbordamiento horizontal general a 320, 375, 768, 1024, 1440 y 1920 px en claro y oscuro. Se comprobaron la navegación, el menú lateral por toque, la contracción del sidebar, los temas, el foco, el teclado, el cierre de sesión, los estados y los flujos de acceso, cuentas y CSV. |
| Accesibilidad | 34 auditorías axe con reglas etiquetadas de WCAG A/AA hasta 2.2, sin incidencias en el recorrido final. Se comprobó el árbol accesible del perfil. Se corrigieron el nombre accesible del control de cuenta y el contraste transitorio durante el cambio de tema. |
| Capturas | 16 imágenes revisadas de login, administración, gestión de usuarios e inicio del participante en ambos temas, a 375 y 1440 px. Los datos son ficticios y las capturas se toman fuera de los diálogos de credenciales. [Capturas](screenshots) |

La identidad institucional sigue siendo provisional. Queda pendiente una revisión manual con lectores de pantalla y una evaluación integral de WCAG 2.2 AA en navegadores y ayudas técnicas adicionales. [Sistema de diseño](DESIGN_SYSTEM.md)

## Fase 4.1 · Selector de tema y copia de contraseñas

En Google Chrome 158 sobre Fedora 44 KDE se comprobó que las opciones del selector nativo en modo oscuro tenían texto claro y fondo computado transparente. El nuevo menú usa botones, roles de menú de selección única y los tokens de la aplicación para controlar el contraste en los dos temas. El diálogo común de credenciales copia solo la contraseña y confirma la operación cuando el navegador termina de escribirla.

| Validación | Resultado observado |
| --- | --- |
| Unitarias | 28/28. Incluyen los 25 casos anteriores y tres casos de renderizado inicial, uno por preferencia, con menú cerrado y selección única. |
| Integración | 29/29 con el recorrido en navegador habilitado. Pasaron los 28 escenarios existentes de base de datos, identidad, persistencia y gestión. El nuevo escenario confirmó el tema guardado por Chrome en PostgreSQL. |
| Navegación y contraste | Chrome con Playwright verificó puntero, clic exterior, foco, Escape, flechas, Inicio, Fin, Tab, toque y persistencia. El texto de las tres opciones alcanzó al menos 4,5:1 en ambos temas sin situar el puntero sobre ellas. El menú abierto se verificó a 320, 375 y 1440 px. Las ocho páginas del recorrido conservaron las seis anchuras de la fase anterior. |
| Portapapeles | La escritura real y la lectura de vuelta coincidieron con la contraseña exacta tras el alta, la renovación y la reactivación. Se simuló la denegación de acceso y se verificaron la ausencia de confirmación prematura, el aviso de fallo y la retirada del valor de la interfaz al cerrar. Las cuentas utilizadas fueron ficticias y las pruebas usaron PostgreSQL aislado. |
| Accesibilidad y capturas | 39 auditorías axe sin incidencias, incluidas las del menú abierto en claro y oscuro y el diálogo de credenciales. Revisadas cuatro capturas nuevas a 375 y 1440 px. [Capturas](screenshots) |
| Compilación y servicio | TypeScript, ESLint, Webpack y `git diff --check` correctos. `/api/health` y `/api/ready` devolvieron 200 en el servidor local. |

Las comprobaciones de navegador se ejecutaron con Chrome en modo headless en el equipo Fedora KDE. La evaluación manual con lectores de pantalla sigue pendiente. [Sistema de diseño](DESIGN_SYSTEM.md)

### Corrección del origen local al iniciar sesión

Se reprodujo el 403 «Origen no permitido» al abrir el formulario en `localhost:3000` con `BETTER_AUTH_URL` configurado en `127.0.0.1:3000`. La navegación desde un alias de loopback en el mismo puerto redirige a la dirección configurada. La API conserva la comprobación exacta del origen.

Pasaron 28 pruebas unitarias y 30 de integración, incluido el nuevo caso de alias local y el recorrido de Chrome iniciado en `localhost`. Pasaron el build con Webpack, TypeScript y ESLint. En el servidor local se comprobó la redirección 307 hacia `127.0.0.1:3000/login` y el estado 200 de login, salud y disponibilidad.

## Fase 5 · Personalización institucional

Rama `feat/institutional-customization` sobre `d5f6acb`, que contiene las fases anteriores y la corrección de origen local. Antes de implementar pasaron las 28 pruebas unitarias, las 30 de integración y las 39 auditorías axe de la línea base.

| Validación | Resultado observado |
| --- | --- |
| Dependencias, esquema y compilación | `npm ci` completado y `npm audit` sin avisos. Validación y generación Prisma, TypeScript, ESLint y build de Webpack correctos. |
| Migración en desarrollo | `202612170001_institutional_customization` aplicada. Cinco migraciones y cero pendientes. La huella previa de usuarios, cuentas, sesiones, auditorías y campos existentes de identidad coincidió después de migrar. Se comprobó una sola versión inicial y la identidad existente quedó publicada. |
| Unitarias e integración | 35 unitarias y 37 escenarios de integración. Incluyen restricciones de rol y origen, validación de colores y archivos, aislamiento de borradores, fallos parciales, versiones concurrentes, historial, restauración y conservación de cuentas y preferencias. |
| Persistencia | En una base aislada se publicó una configuración con imagen. Se repitió el seed, se reinició Next.js y se recuperaron el mismo nombre visible y los mismos bytes de la imagen. |
| Navegador y accesibilidad | Chrome 158 con Playwright completó los recorridos anteriores y el editor. Se verificaron los modos claro y oscuro, el teclado en la vista previa, carga, descarte, publicación, restauración y ausencia de desbordamiento. Las 39 auditorías anteriores y 7 nuevas terminaron sin incidencias. |
| Capturas | Siete imágenes nuevas de la edición en escritorio y móvil y de la configuración publicada en acceso, administración y participante. Todas usan datos e imágenes ficticios. [Capturas](screenshots) |
| Servicio local | El acceso devolvió HTTP 200. El editor redirigió al login y la API administrativa devolvió 401 sin sesión. Salud y disponibilidad devolvieron HTTP 200. `git diff --check` correcto. |

Quedan pendientes la identidad oficial, la evaluación manual con lectores de pantalla y la política de retención de archivos. Las referencias retiradas se conservan para restaurar versiones. [Guía y arquitectura de personalización](INSTITUTIONAL_CUSTOMIZATION.md)

## Fase 6 · Biblioteca multimedia

Rama `feat/media-management` basada en `e0f7593`, que incluye la personalización institucional y las fases anteriores. La línea base pasó 35 pruebas unitarias, 37 de integración y 46 auditorías axe. La rama había partido de `main` y se ajustó al commit de la Fase 5 antes de implementar.

| Validación | Resultado observado |
| --- | --- |
| Dependencias y compilación | Instalación limpia con Node 24 y auditoría npm sin avisos. Prisma validado y generado. TypeScript estricto, ESLint sin advertencias y compilación de producción mediante Webpack correctos. La validación reutiliza Sharp y los binarios del equipo, sin nuevas dependencias npm. |
| Migración en desarrollo | `202612180001_media_management` aplicada. Seis migraciones y cero pendientes. Coincidieron las huellas de usuarios, cuentas, sesiones, auditoría, configuración institucional, imágenes e historial. |
| Unitarias e integración | 52 unitarias y 48 escenarios de integración, incluidos 17 casos unitarios y 11 escenarios nuevos. Se comprobaron formatos, autorización, concurrencia de cargas, archivo parcial, auditoría, descarga y persistencia después de repetir el seed y reiniciar Next.js. |
| Transmisión local | Se verificaron 200, 206 y 416, tamaño y contenido de los rangos y continuidad del servicio tras desconectar un cliente. Ocho rangos simultáneos entregaron 512 KiB en 70 ms. Una medición adicional entregó 2 MiB en 126 ms, con RSS del proceso de Next.js de 192 364 KiB al comienzo y 196 192 KiB en el máximo observado. Las mediciones son locales con MP4 sintéticos. |
| Navegador y accesibilidad | 51 auditorías axe sin incidencias, cinco nuevas. Chrome verificó progreso de carga, error, teclado y foco, edición, reproducción y subtítulos. La lista y la cuadrícula se comprobaron a 320, 375, 768, 1024, 1440 y 1920 px. Se revisaron siete capturas nuevas con datos ficticios. [Capturas](screenshots) |
| Servicio local | En el build de producción, login y ambas sondas devolvieron 200. `/admin/multimedia` redirigió al login sin sesión y las dos API multimedia devolvieron 401 sin sesión. |

Quedan pendientes la prueba de capacidad para 40 usuarios simultáneos en infraestructura representativa, la evaluación manual con lectores de pantalla y la autorización institucional de YouTube y Vimeo. El almacenamiento externo queda preparado mediante una interfaz. La integración de permisos de participantes corresponde a los cursos. [Guía de la biblioteca multimedia](MEDIA_MANAGEMENT.md)

## Actualización de identidad visual

Se comparó el PNG local con el original de la Asociación Hechos y coincidieron byte a byte. Chrome verificó el isotipo a proporción 1:1, los colores azul marino y blanco, el favicon con la transparencia original y la ausencia de desbordamientos en las ocho rutas del recorrido, a seis anchuras y en ambos temas. Las pruebas confirmaron la prioridad del logotipo y del favicon publicados, y la recuperación del nombre y los recursos personalizados después del reinicio.

Pasaron 52 pruebas unitarias, 48 escenarios de integración y 51 auditorías axe. También pasaron TypeScript, ESLint, el build de Webpack y `git diff --check`. La portada, el acceso, ambos archivos de identidad y las sondas de salud devolvieron 200 en el servidor local. La aprobación institucional de la variante monocromática sigue pendiente. [Sistema de diseño](DESIGN_SYSTEM.md)

## Fase 7 · Formación

En `feat/training-portal` se validó el esquema y Prisma informó de siete migraciones aplicadas y ninguna pendiente en desarrollo. En una base aislada se aplicaron las siete migraciones desde cero. Se añadieron la administración y el catálogo de cursos, categorías y lecciones, la vista previa, el reproductor existente, la autorización de recursos asociados a cursos publicados y la auditoría de operaciones. [Guía](TRAINING.md)

Con Node 24 se ejecutaron TypeScript, ESLint, 52 pruebas unitarias, build de producción Webpack y la integración completa: 30 pruebas de base e identidad, 7 de personalización, 13 de multimedia y formación y una de persistencia tras reinicio. La integración incluye permisos, referencias multimedia, estados, orden y auditoría. Chrome comprobó las tres páginas nuevas a 375 y 1440 píxeles en claro y oscuro, con 12 auditorías axe sin incidencias ni desbordamiento horizontal. `npm audit` informó cero vulnerabilidades. Las capturas de prueba se guardaron en un directorio temporal con datos ficticios.

El propietario facilitó posteriormente los criterios de aceptación; se conservan en [Fase 7: aceptación](FASE_7_ACEPTACION.md). La revisión automatizada de accesibilidad no sustituye una revisión con ayudas técnicas.

En el servidor local con la compilación de producción, `/api/health` y `/api/ready` respondieron 200; `/formacion` y `/admin/formacion` redirigieron al acceso sin sesión (307), y `/api/admin/formacion` respondió 401.

### Revisión final de aceptación

El catálogo incorpora búsqueda por título o resumen, categoría, orden y paginación en servidor. La publicación rechaza cursos sin lecciones o con lecciones sin vídeo ni PDF. La [matriz de los 45 criterios](FASE_7_ACEPTACION.md) enlaza cada resultado con su prueba; incluye comprobaciones de GET, HEAD y Range, bloqueo de cuentas inactivas o con contraseña temporal, recursos ajenos, cambios de estado, concurrencia y persistencia tras reinicio. Las pruebas trabajaron con cuentas, base y almacenamiento aislados.

En la ejecución final pasaron 52 unitarias y 55 de integración (30 de identidad y base, 7 institucionales, 17 de multimedia y formación y una de reinicio), incluidas 63 auditorías axe automatizadas: 39 de identidad, 7 institucionales, 5 de multimedia y 12 de formación. Prisma validó el esquema y confirmó siete migraciones aplicadas y ninguna pendiente. TypeScript, ESLint, build Webpack, `git diff --check` y `npm audit` (cero vulnerabilidades) finalizaron correctamente. Las capturas se guardaron fuera del repositorio en `/tmp/hechos-fase7-aceptacion`.

La traza del aviso de `pg` apuntó a consultas anidadas de Prisma en transacciones interactivas. La lectura de recursos y la validación de publicación se dividieron en consultas secuenciales. La ejecución final con `NODE_OPTIONS=--trace-deprecation` no mostró el aviso. Una prueba institucional también presentó un cierre intermitente de socket al reutilizar conexiones tras ejecutar Chrome mediante `spawnSync`; su cliente HTTP de pruebas utiliza ahora conexiones independientes y la ejecución final pasó.

El servidor local de producción quedó en `127.0.0.1:3000`: `/login`, `/api/health` y `/api/ready` respondieron 200; los dos portales de formación redirigieron sin sesión y la API administrativa respondió 401. No se modificó la configuración institucional publicada de desarrollo.

## Fase 10.1 · Panel administrativo con indicadores reales

En la rama `feat/employment-portal`, partiendo de `d783d25`, se sustituyó el resumen anterior de `/admin` por indicadores agregados de usuarios, cursos y progreso, multimedia y empleo. Las métricas consultan PostgreSQL con conteos, agrupaciones y suma de metadatos; la vista no carga listados ni devuelve datos personales. El esquema conserva sus diez migraciones; no fue necesario crear otra.

| Validación | Resultado observado |
| --- | --- |
| Unitarias | 90/90, incluidas cinco comprobaciones de formato del tamaño. |
| Integración | 68 escenarios aprobados en la suite completa. Se comprobó cada grupo de métricas con filas ficticias en PostgreSQL aislado, rechazo de acceso sin sesión y del rol participante, ausencia de campos personales y regresión de las fases anteriores. |
| Chrome y responsive | Grupo aislado de dashboard: 2/2 pruebas. Chrome inició sesión como administrador de prueba, cotejó las cifras con el resumen PostgreSQL, probó 375 y 1440 px en claro y oscuro y no encontró desbordamiento horizontal. Se verificó el foco en el enlace de salto. |
| Accesibilidad | Cuatro auditorías axe en el panel (dos anchuras por dos temas), sin incidencias. Esto no sustituye una revisión WCAG integral ni una prueba con lector de pantalla. |
| Persistencia | La prueba adicional de reinicio recuperó las filas de cursos, progreso, multimedia y empleo. El runner completo tuvo 7 pruebas de persistencia correctas. |
| Esquema y compilación | Prisma válido; TypeScript, ESLint y build de producción con Webpack correctos. Las diez migraciones se aplicaron en la base de integración aislada. |
| Evidencia | Cuatro capturas generadas en `/tmp/hechos-dashboard-shots-*` (claro/oscuro y 375/1440 px), fuera del repositorio. `git diff --check` correcto. |

El estado de cuentas activas representa `banned = false`, no sesiones conectadas. El progreso cuenta participantes distintos y filas con finalización; no significa que el curso se haya aprobado. La disponibilidad de recursos no implica uso. La oferta publicada y la vigencia se muestran por separado. Véanse las fórmulas y limitaciones en [Panel administrativo](ADMIN_DASHBOARD.md) y el detalle criterio por criterio en [aceptación de Fase 10.1](FASE_10_1_ACEPTACION.md).

## Fase 12.3.1-A · trabajo preliminar, no completada

Se han definido y probado reglas preliminares de facultades institucionales; todavía no existe persistencia de autorizaciones ni flujo habilitado de designación, aprobación, publicación o consulta de versiones autorizadas. Las reglas no se usan para conceder acceso. Los bloqueos anteriores permanecen activos y no hay migración nueva. [Detalle y pendientes](legal/INSTITUTIONAL_AUTHORIZATION.md).

La prueba de error del panel se completó después: Chrome vio el estado genérico en una falla controlada de una dependencia de PostgreSQL aislado, sin datos internos; tras restaurar la tabla, la recarga recuperó los indicadores. El botón Reintentar apareció, pero la evidencia de recuperación se obtuvo mediante recarga. Sigue pendiente la evaluación manual con tecnologías de asistencia. No se verificó accesibilidad integral WCAG.

## Fase 10.2 · Informes administrativos y CSV

Se añadió `/admin/informes` con informes de Usuarios, Formación, Multimedia y Empleo; los filtros, los conteos y la paginación consultan PostgreSQL. `/api/admin/informes` genera CSV solo para administradores y audita exportaciones con sus filtros no textuales, sin registrar filas ni términos de búsqueda. La exportación conserva exactamente los filtros visibles, excluye la paginación y queda limitada a 5000 filas, 20 MiB y 12 descargas por minuto por administrador. No hay migraciones ni servicios externos.

| Validación | Resultado observado |
| --- | --- |
| Unitarias | 94/94. Incluyen BOM/UTF-8, separador, CRLF, comillas, saltos, inyección de fórmulas y límites de filas/bytes. |
| Integración completa | 70 escenarios aprobados con PostgreSQL aislado, incluidos autenticación, los cuatro informes, filtros, paginación, exportación vacía, auditoría y regresión. Nueve comprobaciones de navegador quedaron omitidas en la ejecución general (grupos de navegador se ejecutan por separado). |
| Grupo de informes | 2/2 pruebas de HTTP y Chrome. Se descargó `informe-usuarios.csv`, se verificaron BOM y contenido, se recorrieron los cuatro informes y se comprobaron filtros, 375/1440 px y ambos temas. |
| Accesibilidad | Cuatro auditorías axe del informe en Chrome, dos anchuras por dos temas, sin incidencias. No es una declaración de conformidad WCAG global. |
| Persistencia y migraciones | Siete pruebas de reinicio de la suite completa pasaron. Las diez migraciones se aplicaron en PostgreSQL aislado; la base habitual informa esquema actualizado y no recibió migraciones. |
| Calidad | Prisma, TypeScript, ESLint, build de producción Webpack y `git diff --check` correctos. |

El caso de error del panel también se probó por separado en Chrome con la base efímera: consulta fallida, mensaje sin detalles internos, restauración de la tabla y recuperación del panel tras recarga. La aplicación habitual no se detuvo ni sus datos se tocaron. Excel instalado y revisión manual WCAG siguen pendientes.

Las capturas y el archivo CSV ficticio descargado por Chrome se conservaron como evidencia temporal en `/tmp/hechos-reports-shots-AybXjf/` (no se añadieron al repositorio).

Las definiciones, columnas y filtros están en [ADMIN_REPORTS.md](ADMIN_REPORTS.md); la evidencia criterio por criterio está en [FASE_10_2_ACEPTACION.md](FASE_10_2_ACEPTACION.md). Queda pendiente abrir el archivo con Microsoft Excel instalado y una revisión manual de accesibilidad con ayudas técnicas. No se implementaron BI ni dashboards externos y no se inició la Fase 11.

## Fase 12.3.1-B · autorización institucional

Se ha añadido persistencia de mandatos y facultades selladas, actos jurídicos por versión, revocación, autorización en servidor, incorporación inicial supervisada deshabilitada por defecto y consulta autenticada de publicaciones válidas. La publicación real queda sin facultades ni autorización institucional concedidas. La migración incremental nueva no se ha aplicado a la base habitual. Véanse el procedimiento, las pruebas y límites en [autorización institucional](legal/INSTITUTIONAL_AUTHORIZATION.md).

La validación técnica de 12.3.1-B registró 106 unitarias, 94 pruebas de integración y build satisfactorios; el grupo visual final de autorización y el estado de error se verificaron por separado. La evidencia y el alcance preciso constan en [autorización institucional](legal/INSTITUTIONAL_AUTHORIZATION.md). No se han concedido facultades reales ni aplicado migraciones a la instalación habitual.

## Fase 12.3.2 · preferencias y consentimiento

El tema de cuenta se puede consultar y cambiar desde privacidad reutilizando la persistencia existente. Se ha preparado un motor de evidencia y retirada con catálogo vacío y sin finalidades reales habilitadas; la única finalidad ficticia se limita a pruebas en base aislada mediante comprobaciones explícitas. La migración nueva no se ha aplicado a la base habitual. Véanse [finalidades](legal/PROCESSING_PURPOSES.md), [gestión](legal/CONSENT_MANAGEMENT.md) y [aceptación](legal/PHASE_12_3_2_ACCEPTANCE.md).

Validación de 12.3.2: 110 pruebas unitarias, 96 de integración, TypeScript, ESLint, Prisma y build correctos. Los recorridos visuales y axe incluyeron el estado sin finalidades, el flujo ficticio, ambos temas y tamaños, y el error controlado. La revisión jurídica y cualquier finalidad opcional real siguen pendientes.

## Fase 12.3.3 · control provisional de vídeo externo

Ante la ausencia de información jurídica específica aprobada, los reproductores incrustados de YouTube y Vimeo permanecen desactivados en formación y vista previa. La CSP bloquea marcos externos y las preferencias existentes no se consideran consentimiento. Las implicaciones para cursos dependientes de esos vídeos, las decisiones pendientes y las evidencias están en [privacidad de medios externos](legal/EXTERNAL_MEDIA_PRIVACY.md) y [aceptación](legal/PHASE_12_3_3_ACCEPTANCE.md).

## Fase 12.3.3-A · avance de continuidad

Se añade un informe administrativo sin datos de participantes y una barrera de publicación de lecciones con vídeo externo bloqueado. La existencia de documentos no se interpreta como equivalencia. No se cambia el estado de cursos publicados ni el progreso histórico. La clasificación equivalente, la vía real de continuación y el flujo de consentimiento por proveedor siguen pendientes; la fase no está completada. [Continuidad](legal/EXTERNAL_MEDIA_CONTINUITY.md).

## Validación de separación de roles · 29-12-2026

Se verificaron con sesiones reales ADMIN y USER el destino tras login, la prioridad del cambio obligatorio, la separación de navegación y los controles HTTP del servidor. Chrome comprobó ambos roles, vistas previas de cursos y ofertas, cuenta compartida, menús móvil/escritorio, teclado y ocho auditorías axe en claro/oscuro. También pasaron las regresiones visuales de identidad y usuarios (29 pruebas y 39 auditorías axe), empleo, formación y biblioteca multimedia, incluida la reproducción local. La revisión manual completa con ayudas técnicas continúa pendiente.

La regresión de integración aislada terminó con 84 pruebas aprobadas y 11 visuales omitidas en la ejecución general; se ejecutaron por separado los grupos visuales de roles, empleo y multimedia/formación. TypeScript, ESLint, 119 unitarias y build Webpack con Node 24.24.0 aprobaron. El build precisó ejecutarse fuera del sandbox por un fallo de captura de stdout de procesos hijo; no se desactivó TypeScript. Se corrigió el destino administrativo en el formulario de login descubierto durante la prueba real. No se utilizó la base habitual para pruebas o migraciones. [Detalle](AUTHENTICATION.md).

## Favicon oficial · 29-12-2026

El HTML de hechos.eu declara PNG oficiales de 32 × 32, 192 × 192 y 180 × 180; los tres archivos locales son idénticos byte a byte a los recursos oficiales descargados. Se usan sin recoloreado en ambos temas. La pestaña permanece fija al favicon oficial incluso si existe una referencia histórica personalizada; el logotipo personalizado mantiene su comportamiento. La documentación de personalización explica esta prioridad.

Con Node 24.24.0 pasaron TypeScript, ESLint, 123 unitarias y build de producción Webpack. Chrome comprobó las seis combinaciones de login, panel y portal participante con claro/oscuro, la solicitud automática del PNG de 32 píxeles, respuestas HTTP 200 de los tres recursos, contenido idéntico, ETag con respuesta 304 y `Cache-Control: public, max-age=0`. Una prueba con favicon personalizado ficticio confirmó que no desplaza al oficial. La integración institucional aprobó 7 pruebas, incluido su recorrido visual y 7 auditorías axe. Se usaron copias de una base exclusivamente ficticia ya migrada; no se ejecutaron migraciones ni se modificó PostgreSQL habitual. Las bases ficticias se conservaron.
