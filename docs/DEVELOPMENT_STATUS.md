# Estado de desarrollo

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
