# Personalización institucional

## Guía para administración

1. Abre **Administración → Personalización**. La versión publicada se indica en la parte superior.
2. Edita el nombre, el eslogan, los textos, el contacto y los enlaces. Deja vacíos los datos pendientes de confirmación por la asociación.
3. Selecciona los colores con las muestras visuales o introduce un código hexadecimal. Revisa las advertencias de contraste y compara **Claro** y **Oscuro** en la vista previa.
4. Selecciona las imágenes desde tu dispositivo. La vista previa carga copias privadas. **Quitar** retira la imagen del borrador. Al publicar, el logotipo vuelve a su variante predeterminada si se retiró su personalización. El favicon es el icono oficial fijo de la asociación.
5. Pulsa **Publicar cambios** y confirma. Las nuevas cargas muestran la versión publicada. **Descartar cambios** recupera la última versión conocida por el editor.
6. Para recuperar una versión, elige **Restaurar versión** en el historial. **Restaurar valores predeterminados** recupera los textos y la paleta provisionales. Ambas acciones publican otra versión y mantienen el historial.
7. Si otra persona publicó mientras editabas, el servidor te pedirá cargar la versión reciente. Al cargarla, se reemplaza el borrador que tenías abierto.

## Campos y destinos

| Sección | Campos | Uso |
| --- | --- | --- |
| Identidad | Nombre, eslogan y logotipo | Portada, cabeceras de acceso, administración y participante y metadatos. El favicon oficial permanece fijo. |
| Apariencia | Color principal, secundario y de acento | Superficies de marca, enlaces, acciones e indicadores en ambos temas. |
| Imágenes | Fondo de acceso e imagen de bienvenida | Pantallas de autenticación y saludo del participante. |
| Contenidos | Títulos y descripciones de bienvenida, formación y empleo y pie de página | Bienvenida y pie actuales. Formación y empleo quedan disponibles como datos para sus fases. |
| Contacto y enlaces | Correo, teléfono, dirección, página oficial, redes y páginas legales | Pie de página en las superficies públicas y privadas. |

El acceso a las rutas privadas sigue sujeto a los permisos existentes. Las preferencias Claro, Oscuro y Sistema se guardan por cuenta y se mantienen al publicar o restaurar.

## Arquitectura y persistencia

`SiteSettings` conserva la fila publicada con identificador 1. Sus columnas tipadas reúnen textos, colores, identidad, contacto y referencias opcionales a cuatro imágenes. `socialLinks` y `legalLinks` son listas de hasta seis objetos con dos propiedades obligatorias, `label` de hasta 55 caracteres y `url` HTTP o HTTPS de hasta 500. Zod rechaza claves adicionales. La versión es un entero que se incrementa en cada publicación. Fecha y responsable permiten atribuir el cambio.

`InstitutionVersion` conserva instantáneas del mismo esquema editable, junto con fecha, responsable, operación, versión de origen cuando se restaura y campos afectados. La migración guarda una instantánea inicial del contenido existente y el seed inicializa instalaciones nuevas. Al repetir el seed se conservan las personalizaciones.

El módulo de escritura valida sesión, rol, origen, contenido y recursos. Actualiza `SiteSettings` con una condición sobre su versión. Una transacción PostgreSQL incluye el cambio de versión, la instantánea, la marca de publicación de recursos y los eventos de `AuditLog`. Una edición concurrente devuelve 409. El historial se consulta en páginas de 20. Se conserva el nombre del responsable tal y como figuraba al publicar.

## Colores

Los valores se normalizan a hexadecimal de seis dígitos. El editor valida el color secundario y presenta advertencias cuando no cumple las condiciones de la paleta; el color de acento es decorativo y no debe utilizarse como único indicador de estado. El sistema deriva colores de acción y texto a partir de la marca publicada. Éxito, advertencia, error y foco conservan sus roles. [WCAG sobre contraste](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

La arquitectura distingue tres grupos: los colores institucionales publicados (`--brand-*` y `--hero*`), los estructurales definidos en `tokens.css` (fondos, superficies, texto y bordes) y los funcionales (éxito, advertencia, error e información). `palette()` conserva los valores de marca y deriva `--action-light`, `--action-dark` y sus textos y variantes hover. Los derivados se ajustan para alcanzar al menos 4,5:1 frente a las superficies actuales y el texto del botón; no se escriben en la base de datos. La vista previa usa la misma función y muestra ejemplos de acción y enlace en cada tema. Las pruebas cubren también colores extremos; no equivalen a evaluar todos los controles o todas las combinaciones de futuros fondos. Si cambian los fondos estructurales se deben actualizar las referencias de contraste y repetir las pruebas antes de publicarlos.

El fondo seleccionado de las superficies de marca también se deriva para mantener al menos 3:1 frente al color principal, y su texto mantiene al menos 4,5:1. El color secundario original continúa disponible en `--brand-secondary`: los módulos que lo usan directamente para iconos o bordes deben revisarse al aplicar una nueva paleta estructural. La etapa preparatoria no cambia los valores guardados, las imágenes ni el historial de versiones.

## Imágenes y almacenamiento

| Recurso | Entrada máxima | Límite de decodificación | Salida |
| --- | --- | --- | --- |
| Logotipo | 2 MiB | 4096 px por lado y 12 Mpx | WebP que conserva proporciones hasta 960 px |
| Favicon | 2 MiB | 4096 px por lado y 12 Mpx | PNG de 48 × 48 px con fondo transparente |
| Fondo del login | 10 MiB | 7000 px por lado y 24 Mpx | WebP de hasta 2200 px |
| Bienvenida | 10 MiB | 7000 px por lado y 24 Mpx | WebP de hasta 1800 px |

Sharp verifica el formato real y decodifica y recodifica PNG, JPEG y WebP fijos. La firma se comprueba antes de decodificar. Se rechazan SVG, archivos animados, ejecutables, imágenes dañadas y entradas fuera de límites. Las salidas omiten metadatos de entrada. [Constructor y límites de Sharp](https://sharp.pixelplumbing.com/api-constructor/) · [Recodificación](https://sharp.pixelplumbing.com/api-output/)

El almacenamiento local predeterminado es `media/institution/`, excluido de Git y del contexto Docker. `INSTITUTION_ASSET_DIR` permite elegir otra carpeta dentro de `media/` o una ruta externa al proyecto, con permisos para el usuario de Next.js. Los archivos nunca se escriben en el árbol de código público, en `.next` o en PostgreSQL. Los nombres se generan a partir de UUID y se validan antes de formar la ruta. La base guarda el UUID, el tipo de contenido, tamaño, dimensiones, autor y fechas. La interfaz admite sustituir el almacenamiento por un adaptador compatible con S3 en una fase posterior. Las copias de seguridad deben abarcar base y directorio persistente.

La carga escribe el archivo antes de registrar sus metadatos y su auditoría. Si la transacción falla y se confirma que esos metadatos no existen, se retira el archivo recién generado. Si el resultado de la base es incierto, el archivo puede quedar huérfano y permanece privado. La publicación rechaza referencias inexistentes, archivos ausentes o referencias a borradores ajenos. Los archivos retirados se conservan para permitir restaurar versiones. Los borradores abandonados y la limpieza de archivos huérfanos quedan pendientes de una política de retención.

## API y acceso público

| Operación | Ruta |
| --- | --- |
| Leer configuración vigente | GET `/api/admin/settings` |
| Publicar | PATCH `/api/admin/settings` |
| Cargar una imagen | POST `/api/admin/settings/assets?slot=…` con el archivo como cuerpo |
| Ver una imagen propia o publicada desde el editor | GET `/api/admin/settings/assets/{id}` |
| Consultar el historial | GET `/api/admin/settings/history` |
| Restaurar valores iniciales o una versión anterior | POST `/api/admin/settings/restore` |
| Leer una imagen vigente | GET `/api/institution/assets/{id}` |

Las operaciones administrativas requieren rol ADMIN, cuenta activa y contraseña personal. Las escrituras usan origen exacto y límites por actor. Los enlaces de usuario se validan como URLs HTTP o HTTPS sin credenciales. React renderiza los textos como texto. Las rutas de imágenes devuelven un tipo de contenido conocido, limitan la ejecución de contenido y usan `no-store`. Los borradores solo se sirven a su autor en la ruta privada. Las imágenes de versiones anteriores vuelven a servirse al público si una restauración vuelve a referenciarlas.

## Actualización y comprobación

El servidor comparte la lectura de marca dentro de cada render mediante la caché de React. Cada nueva carga solicita la configuración vigente. El editor refresca su página al publicar. Las pestañas abiertas pueden mostrar una versión anterior hasta recargarse, y una navegación de Next.js puede reutilizar un layout ya cargado. El flujo de publicación no recompila ni reinicia el servidor.

Con servicios locales disponibles, ejecuta `npm run db:migrate`, `npm run build -- --webpack` y `HECHOS_VISUAL_TEST=1 npm run test:integration`. Las pruebas usan PostgreSQL y archivos aislados, datos ficticios y Chrome con axe. El recorrido incluye publicación, restauración, archivos, concurrencia y una comprobación tras repetir el seed y reiniciar Next.js. [Estado de desarrollo](DEVELOPMENT_STATUS.md) · [Capturas](screenshots)

## Favicon oficial

La pestaña utiliza el PNG oficial de 32 × 32 de [hechos.eu](https://hechos.eu/wp-content/uploads/2023/03/cropped-isotipo_hechos-32x32.png); también se incluyen las variantes oficiales de 192 × 192 y 180 × 180 para navegadores y Apple. Los PNG se sirven sin recolorear en ambos temas. Las referencias a favicons personalizados ya guardadas se conservan para el historial y compatibilidad, pero no reemplazan el icono oficial ni se ofrecen en el editor. El resto de la personalización, incluido el logotipo, no cambia. Al actualizar, la nueva URL de 32 × 32 evita reutilizar el SVG anterior desde la caché.
