# Hechos Conecta

Plataforma privada de formación y empleo de Asociación Hechos (Burgos). Incluye acceso privado, recuperación por correo, gestión administrativa de participantes y una interfaz con temas claro, oscuro y del sistema.

## Arranque local

Desde la raíz, usa Node 24 (versión de referencia en .nvmrc), npm, Docker Engine y Compose. Los puertos 3000, 5433, 1025 y 8025 deben estar disponibles. Si ya utilizas nvm, ejecuta `nvm use`. En este equipo el Node del sistema es 22 y hay un Node 24 temporal para reproducir la verificación. Para reutilizar la copia temporal en la sesión Bash de este equipo, ejecuta los comandos siguientes. La función hace que la CLI de npm de Fedora utilice el mismo Node 24.

```bash
export PATH="/tmp/hechos-f1-node24/node_modules/.bin:$PATH"
npm() { node /usr/bin/npm "$@"; }
```

```bash
node --version
node scripts/init-env.mjs
npm ci
docker compose config -q
docker compose up -d --wait
npm run db:validate
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Abre [la aplicación local](http://127.0.0.1:3000). El inicializador conserva cualquier .env existente. Si personalizas la contraseña, mantén coherentes POSTGRES_PASSWORD y DATABASE_URL. Las variables de inicialización de PostgreSQL se aplican al crear un volumen vacío.

## Validación y producción local

```bash
npm run typecheck
npm run lint
npm test
npm run build
HECHOS_TEST_DATABASE_URL="<URL del PostgreSQL dedicado de pruebas>" npm run test:integration
npm start
```

Antes de integración, prepara el PostgreSQL dedicado y el buzón aislado descritos en la [guía de autenticación](docs/AUTHENTICATION.md); la suite puede borrar registros ficticios y requiere las autorizaciones aplicables. Para incluir Chrome y axe, añade `HECHOS_VISUAL_TEST=1` a ese comando. Si Turbopack no puede abrir su puerto interno en un entorno restringido, compila con `npm run build -- --webpack`.

Usa un único servidor en el puerto 3000. Desde otra terminal:

```bash
curl -i http://127.0.0.1:3000/api/health
curl -i http://127.0.0.1:3000/api/ready
docker compose ps
```

Para ensayar la caída en un entorno local sin usuarios, ejecuta `docker compose stop postgres`, solicita ambas rutas y recupera el servicio con `docker compose up -d --wait`. Salud debe seguir en 200 y disponibilidad pasar de 200 a 503 y volver a 200 tras el arranque. El volumen se conserva. Si tu usuario ya pertenece al grupo docker pero la sesión aún no lo refleja, puedes ejecutar un comando con `sg docker -c 'docker compose ps'` y aplicar el mismo patrón a los otros comandos de Compose.

## Identidad privada

Con la aplicación activa, ejecuta `npm run auth:create-admin` en un terminal privado y después `npm run auth:create-user` para dar de alta un participante ficticio. La guía detalla cómo comprobar acceso, cambio obligatorio y recuperación. [Guía de autenticación](docs/AUTHENTICATION.md)

## Documentación

- [Auditoría legal preliminar de la Fase 12.1](docs/legal/PHASE_12_1_ACCEPTANCE.md)

- [Ofertas de empleo (Fase 9.1)](docs/EMPLOYMENT.md)
- [Matriz de aceptación Fase 9.1](docs/FASE_9_1_ACEPTACION.md)
- [Panel administrativo e indicadores (Fase 10.1)](docs/ADMIN_DASHBOARD.md)
- [Informes administrativos y CSV (Fase 10.2)](docs/ADMIN_REPORTS.md)
- [Auditoría de seguridad del MVP (Fase 11.1)](docs/SECURITY_AUDIT.md)
- [Hoja de ruta](docs/ROADMAP.md)

- [Especificación y criterios de aceptación](docs/PROJECT_SPEC.md)
- [Capas y decisiones técnicas](docs/ARCHITECTURE.md)
- [Esquema, migración y entidades futuras](docs/DATABASE.md)
- [Seguridad y protección de datos](docs/SECURITY.md)
- [Fases y entregables](docs/ROADMAP.md)
- [Resultados comprobados y pendientes](docs/DEVELOPMENT_STATUS.md)
- [Guía de biblioteca multimedia](docs/MEDIA_MANAGEMENT.md)
- [Guía de personalización institucional](docs/INSTITUTIONAL_CUSTOMIZATION.md)
- [Sistema de diseño y temas](docs/DESIGN_SYSTEM.md)
- [Instrucciones de colaboración](AGENTS.md)

## Gestión de participantes

Con una sesión ADMIN, abre **Administración → Gestión de usuarios** en [/admin/usuarios](http://127.0.0.1:3000/admin/usuarios). Aplica las migraciones al actualizar instalaciones existentes mediante `npm run db:migrate`. El panel permite realizar las altas habituales desde el navegador. [Guía administrativa y procedimientos CSV](docs/USER_MANAGEMENT.md)

## Personalización institucional

Abre **Administración → Personalización** con una sesión administrativa. El editor permite revisar los cambios en una vista previa antes de publicarlos y recuperar versiones del historial. La primera actualización a esta fase requiere `npm run db:migrate`. Mantén el directorio `media/institution/` o la ruta definida en `INSTITUTION_ASSET_DIR` entre reinicios y en las copias de seguridad. [Guía de uso](docs/INSTITUTIONAL_CUSTOMIZATION.md)

## Biblioteca multimedia

Abre **Administración → Multimedia** con una cuenta administrativa. La validación local requiere `ffprobe`, los binarios Poppler `pdfinfo` y `pdftoppm`, y `prlimit`. Guarda `media/library/` o la ruta `MEDIA_ASSET_DIR` entre reinicios. [Guía de administración](docs/MEDIA_MANAGEMENT.md)

## Formación

La administración de cursos está disponible en [/admin/formacion](http://127.0.0.1:3000/admin/formacion) y el catálogo privado en [/formacion](http://127.0.0.1:3000/formacion). Aplica las migraciones al actualizar una instalación existente. [Guía de formación](docs/TRAINING.md)

## Empleo

Las cuentas ADMIN pueden gestionar borradores y publicaciones desde [/admin/empleo](http://127.0.0.1:3000/admin/empleo). La postulación usa un enlace HTTPS externo y no recopila candidaturas dentro de Hechos Conecta. [Guía y contrato de API](docs/EMPLOYMENT.md)

## Centro legal administrativo

El centro está disponible para administradores en `/admin/cumplimiento-legal` cuando se hayan aplicado las migraciones legales en una instalación autorizada. La preparación, revisión, aprobación y publicación requieren facultades institucionales específicas; no se conceden automáticamente al crear administradores. La incorporación inicial permanece desactivada por defecto y requiere verificación institucional externa. Antes de aplicar migraciones en una instalación con datos, revisa los cambios y verifica una copia de seguridad. [Autorización institucional y evidencias](docs/legal/INSTITUTIONAL_AUTHORIZATION.md).
