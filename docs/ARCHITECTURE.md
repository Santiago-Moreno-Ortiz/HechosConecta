# Arquitectura

Un único proceso Next.js y una base relacional permiten entregar la primera versión en el plazo previsto y operar con un solo despliegue. Las relaciones entre usuarios, cursos e intentos requieren integridad y transacciones. Para la carga objetivo, dividir servicios añadiría despliegues y coordinación antes de disponer de mediciones que lo justifiquen.

| Responsabilidad | Ubicación y contrato |
| --- | --- |
| Presentación | src/app contiene páginas y traduce resultados a HTTP. src/components presenta datos recibidos por propiedades. |
| Aplicación | src/modules agrupa casos de uso por capacidad. La comprobación de disponibilidad recibe la operación de conexión como dependencia. |
| Negocio | Los módulos serán propietarios de sus reglas y pruebas. La configuración tiene un identificador único que PostgreSQL también exige. |
| Acceso a datos | src/lib/database.ts crea el cliente bajo demanda, reutiliza el pool y ejecuta la consulta de disponibilidad. Incorporar consultas específicas junto a cada módulo cuando sean necesarias. |
| Infraestructura | Compose proporciona PostgreSQL. Prisma define el esquema y su historial SQL reproducible. |

App Router permite servir HTML en español y endpoints en el mismo proceso. React y Tailwind resuelven la presentación con tokens semánticos y componentes compartidos. TypeScript estricto comprueba contratos, Zod valida la URL al usar la conexión y Vitest permite probar el servicio con o sin PostgreSQL. El lockfile de npm fija el árbol instalado. Prisma 7 usa cliente generado explícitamente, configuración CLI y adaptador de PostgreSQL. [Instalación de Next.js](https://nextjs.org/docs/app/getting-started/installation) · [Guía de Prisma 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)

La portada lee la identidad institucional en el servidor y recurre a valores provisionales centralizados si PostgreSQL no está disponible. En la fase de personalización, títulos, textos, eslóganes, logos, fondos y colores procederán de configuración persistente. Los componentes recibirán contenido por propiedades y el tema usará variables CSS. La administración permitirá editarlo sin recompilar. Los vídeos y recursos tendrán una interfaz de almacenamiento sustituible. Los proveedores externos se integrarán mediante identificadores validados y plantillas de URL autorizadas.

## Identidad

Los formularios envían operaciones al módulo src/modules/auth. Los Route Handlers traducen HTTP, el módulo aplica las políticas y Better Auth gestiona las credenciales. Las páginas protegidas y las operaciones de escritura verifican el estado del usuario en servidor. El servidor lee el nombre institucional desde SiteSettings para las seis vistas de identidad. El transporte SMTP está aislado en mail.ts. [Contratos y operación](AUTHENTICATION.md)

## Administración de participantes

La página /admin/usuarios y las rutas /api/admin/users comparten los controles de identidad de la fase 2. El módulo users mantiene las consultas paginadas y las reglas de escritura fuera de la presentación. El navegador confirma la importación en lotes acotados para poder informar de éxitos parciales y reanudar mediante una nueva validación.

## Sistema de diseño

`src/app/tokens.css` define los roles cromáticos, tipografía, escala de espaciado y foco. `src/components/ui` reúne las piezas compartidas y `src/components/layouts` compone los espacios privados. Los layouts y las páginas comprueban la sesión en el servidor. Las páginas y las rutas HTTP mantienen sus propios controles de acceso.

El layout raíz resuelve el tema para el HTML inicial. `src/modules/settings` concentra la validación de la preferencia, su persistencia autenticada y la lectura de la marca institucional. CSS resuelve el modo del sistema. [Sistema de diseño](DESIGN_SYSTEM.md)

## Personalización institucional

El editor mantiene el borrador en React. El módulo de configuración usa el registro único publicado y una lectura memorizada por render para compartir la marca entre metadatos, layouts y páginas. El módulo de escritura aplica concurrencia optimista y publica configuración, historial y auditoría en una transacción. El adaptador de archivos guarda imágenes recodificadas fuera de la compilación y las rutas comprueban si son públicas o si pertenecen al borrador del administrador. [Guía de personalización](INSTITUTIONAL_CUSTOMIZATION.md)

## Biblioteca multimedia

`src/modules/media` separa catálogo, reserva de cargas, inspección de formatos, almacenamiento y entrega privada. Los Route Handlers aplican los permisos de identidad existentes. El navegador usa el reproductor HTML5 y una carga binaria por flujo. El almacenamiento privado reutiliza la política de directorios e imágenes institucionales y mantiene archivos y referencias independientes. [Arquitectura multimedia](MEDIA_MANAGEMENT.md)

## Formación

Las validaciones y operaciones de formación residen en `src/modules/training`, las rutas administrativas comprueban sesión, rol y origen, y las páginas de servidor consultan cursos publicados. La entrega multimedia comprueba las relaciones publicadas antes de permitir acceso a participantes. La gestión de referencias comparte el bloqueo transaccional con la biblioteca. [Guía](TRAINING.md)
