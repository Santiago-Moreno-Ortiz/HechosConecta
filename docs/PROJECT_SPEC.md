# Especificación del proyecto

Asociación Hechos, en Burgos, España, necesita una plataforma privada de formación y empleo para jóvenes mayores de edad. Hechos Conecta es el nombre provisional. El plazo orientativo para la primera versión funcional es de 12 días. Quedan por decidir identidad visual, presupuesto e infraestructura definitiva.

## Producto previsto

- Acceso privado sin registro público. Un ADMIN da de alta por correo electrónico. La activación admite enlace de un solo uso o contraseña temporal individual. Incluir cambio y recuperación de contraseña. Los roles son ADMIN y USER.
- Formación con cursos y vídeos de la asociación, subidos directamente o alojados en proveedores autorizados. Cuestionarios configurables asociados al contenido. Seguimiento de reproducción e historial individual de cursos, respuestas y resultados.
- Portal de empleo con vacantes y oportunidades publicadas desde un panel administrativo autogestionable.
- Configuración institucional persistente que permita editar logos, eslóganes, títulos, fondos, colores y textos sin cambios de código. Componentes reutilizables, variables CSS y formularios administrativos. Almacenamiento multimedia sustituible fuera de PostgreSQL. Integraciones externas seguras por proveedor, sin HTML arbitrario.
- Interfaz responsive y accesible con temas claro y oscuro. Español de España, fechas persistentes en UTC y presentación en Europe/Madrid. Capacidad objetivo inicial de 400 usuarios registrados y unos 40 simultáneos.
- Código modular, mantenible, seguro y ampliable. Usar únicamente datos ficticios en desarrollo. La asociación validará políticas legales y procedimientos de protección de datos antes de incorporar usuarios reales.

## Contrato de la fase 1

Inspeccionar directorio, Git, distribución, arquitectura, ejecutables, motor Docker, Compose, puertos y conflictos antes de editar. Preservar el repositorio y comunicar bloqueos. Las instalaciones globales y los cambios al sistema requieren autorización.

Construir un monolito modular en el directorio actual. Separar presentación, aplicación, negocio, datos e infraestructura con src/app, src/components, src/modules y src/lib. Quedan fuera microservicios, Kubernetes y multiempresa. Usar Node 24 LTS recomendado, npm y lockfile versionable, Next.js estable con App Router, React compatible, TypeScript estricto, alias @/, Tailwind, ESLint, Zod, Vitest, Prisma 7 y PostgreSQL 17. Fijar versiones compatibles y estables. Better Auth, shadcn/ui, next-themes y Playwright corresponden a fases posteriores.

Mostrar una portada provisional profesional, identificada con el nombre y el estado de desarrollo. Reservar identidad oficial y diseño definitivo para su aprobación, sin recursos gráficos externos. Limitar la implementación a fundamentos. Autenticación completa, usuarios, cursos, cuestionarios, empleo, editor visual, carga de archivos y dashboards quedan pendientes.

Usar Compose con base hechos_conecta, usuario hechos_app, enlace 127.0.0.1:5433 a 5432, volumen con nombre y pg_isready. Credenciales desde el entorno. Crear .env.example documentado y generar .env local si falta. Excluir secretos, claves, tokens, módulos, compilaciones, multimedia y copias de Git y del contexto Docker.

Configurar prisma.config.ts y adaptador PostgreSQL. Crear una única SiteSettings con identificador fijo, nombre, eslogan opcional, idioma, zona y fechas de creación y actualización. Aplicar migración real, ejecutar seed idempotente y comprobar escritura y lectura. Documentar entidades futuras. Diseñar autenticación en fase 2 a partir del contrato oficial de Better Auth.

GET /api/health indica vida del proceso y GET /api/ready verifica PostgreSQL en tiempo de petición. Fallo de conexión devuelve 503 genérico. Evitar secretos, trazas y consultas durante compilación estática.

## Aceptación y entrega

Validar instalación, Compose, arranque y salud de PostgreSQL, esquema y cliente Prisma, migración, repetición del seed y lectura. Ejecutar TypeScript, ESLint, pruebas unitarias y de integración, fallo reversible de readiness, build de producción, aplicación real, endpoints y exclusiones Git. Corregir fallos sin relajar validaciones.

Entregar instrucciones permanentes en AGENTS.md, guía de arranque, especificación, arquitectura, base de datos, seguridad, hoja de ruta de doce fases y estado comprobado. El informe debe incluir implementación, versiones, estructura, PostgreSQL, migraciones, pruebas individuales, comandos, URL, Git, decisiones, limitaciones y criterios de aceptación. Detenerse tras la fase 1. No hacer commits, publicar ni iniciar la fase siguiente.
