# Biblioteca multimedia

## Guía para administración

1. Abre **Administración → Multimedia**. Busca por título o filtra por tipo, origen y estado. El listado se puede ordenar por fecha, título o tamaño. Los contadores indican recursos disponibles y el espacio ocupado por archivos conservados.
2. Para cargar un archivo, elige el tipo, selecciona el archivo y revisa el título. **Subir archivo** muestra la transferencia real y, después, la validación. Puedes cancelar y volver a intentar la carga completa.
3. Para incorporar un vídeo externo, elige **Añadir vídeo externo** y pega el enlace HTTPS de YouTube o Vimeo. Añade un título y una descripción. Pulsa **Cargar reproductor** en la vista previa solo si quieres conectar con el proveedor.
4. Sube primero la imagen que quieras usar como portada y los archivos WebVTT. Abre **Editar** en el vídeo para asociarlos. Cada pista tiene idioma y etiqueta. Puedes marcar una como predeterminada.
5. Abre **Vista previa** para reproducir un vídeo, ver una imagen, consultar la primera página de un PDF o leer un archivo de subtítulos. El PDF original se ofrece como descarga.
6. Usa **Archivar** cuando el recurso deba dejar de estar disponible. Si una imagen o pista sigue asociada a un vídeo disponible, retira primero esa asociación. El filtro **Archivado** permite consultar los registros conservados.

## Formatos y límites

| Recurso | Entrada | Límite inicial |
| --- | --- | --- |
| Vídeo local | MP4 con una pista H.264 de 8 bits y 4:2:0. Audio AAC opcional. Hasta 4K, 8 horas y dos pistas de audio. | 500 MiB |
| Imagen | PNG, JPEG o WebP fijo. Se recodifica a WebP, hasta 2200 px en el lado mayor. | 10 MiB |
| Documento | PDF completo, hasta 500 páginas, sin cifrado ni JavaScript detectado por Poppler. | 20 MiB |
| Subtítulos | WebVTT UTF-8, con marcas de tiempo válidas y ordenadas. Admite texto de pista y notas, con perfiles de estilo y posiciones personalizados fuera de esta fase. | 1 MiB |

El vídeo se inspecciona sin transcodificar. Se comprueban la marca MP4, la estructura y el tamaño de las cajas, las pistas, los códecs, los paquetes y la duración declarada por el contenedor. Una validación de contenedor y demultiplexado no equivale a decodificar y revisar cada fotograma. La variable de tamaño se expresa en MiB. La imagen usa los límites de decodificación de la Fase 5. El PDF se comprueba con `pdfinfo` y se recodifica su primera página a PNG con `pdftoppm`. [ffprobe](https://ffmpeg.org/ffprobe.html) · [Poppler pdfinfo](https://manpages.debian.org/stable/poppler-utils/pdfinfo.1.en.html)

## Modelo y procesamiento

`MediaResource` registra tipo, origen, estado, título, descripción, metadatos del archivo, administrador responsable y fechas. El UUID del recurso identifica el archivo en el almacenamiento. `MediaTrack` enlaza un vídeo con un recurso WebVTT y conserva un idioma único por vídeo, una etiqueta y una pista predeterminada como máximo. Las portadas y pistas tienen claves foráneas que restringen el borrado.

Un administrador puede iniciar una carga a la vez, con un máximo global de dos. Una reserva en PostgreSQL registra el recurso antes de que se escriba el archivo. Se comprueban cuota, espacio real libre y tamaño de solicitud. El flujo se escribe por partes, con contrapresión y límites efectivos aunque falte `Content-Length`. Se deja un margen mínimo de 128 MiB libres y la operación se acota a 20 minutos. Estados visibles en el catálogo son carga, validación, disponible, fallida y archivada.

Un archivo se valida y se mueve a su ruta final antes de confirmar su estado disponible. La transición y su auditoría son transaccionales. Un fallo o desconexión retira los archivos de esa carga. Si el proceso cae, la reserva sigue en PostgreSQL y la siguiente consulta o carga autorizada concilia reservas vencidas. Los errores de limpieza dejan un registro recuperable. La retirada física desde el panel está fuera de alcance. Se auditan resultado, actor, recurso y hora UTC, con exclusión de bytes y enlaces externos.

## Almacenamiento y configuración

El directorio predeterminado es `media/library/`, excluido de Git y del contexto Docker. `MEDIA_ASSET_DIR` admite otra carpeta privada en `media/` o externa al proyecto, separada de `INSTITUTION_ASSET_DIR`. Haz copias del directorio junto con PostgreSQL y restaura ambos de la misma copia. Los archivos parciales se identifican por el UUID de la reserva. La ubicación debe ser persistente y escribible por la cuenta del proceso.

| Variable | Valor inicial o uso |
| --- | --- |
| `MEDIA_VIDEO_MAX_MIB`, `MEDIA_IMAGE_MAX_MIB`, `MEDIA_PDF_MAX_MIB`, `MEDIA_VTT_MAX_MIB` | 500, 10, 20 y 1 |
| `MEDIA_LIBRARY_MAX_MIB` | 10240. Incluye archivos archivados y previsualizaciones conservados. |
| `MEDIA_FFPROBE`, `MEDIA_PDFINFO`, `MEDIA_PDFTOPPM`, `MEDIA_PRLIMIT` | Binarios disponibles en PATH o rutas explícitas de la instalación. |
| `MEDIA_TEST_FFMPEG` | Opcional. FFmpeg genera exclusivamente el MP4 sintético de las pruebas. |

El entorno local ya trae FFmpeg y Poppler. Se usan sin invocar un intérprete de comandos. `prlimit` acota memoria virtual, CPU y descriptores, y cada proceso tiene un tiempo máximo. Para una imagen Docker de aplicación se puede partir de Node 24 sobre Debian e incluir `ffmpeg`, `poppler-utils` y `util-linux` en la construcción, fijando la imagen base y las versiones al preparar el despliegue. La instalación local y las pruebas de esta fase usan los binarios disponibles en el equipo.

La interfaz de almacenamiento separa escritura por flujo, lectura por rangos, consulta de capacidad y retirada de archivos incompletos. Un adaptador S3 futuro podrá usar objetos privados, una zona de carga y validación, y URLs temporales emitidas tras verificar el acceso al curso. Los archivos no contienen referencias a buckets o servicios externos en esta fase.

## Reproducción y autorizaciones

El reproductor local usa vídeo HTML5 con controles nativos, portada, subtítulos seleccionables y selector de velocidad. Empieza en pausa. Puede emitir eventos de reproducción, pausa, progreso y finalización para su futura integración. Hay una ruta de acceso de bytes separada de la gestión.

| Propósito | Ruta |
| --- | --- |
| Biblioteca | `/admin/multimedia` |
| Listar / añadir vídeo externo | GET / POST `/api/admin/media` |
| Cargar archivo | POST `/api/admin/media/upload?kind=VIDEO`, con cuerpo binario y título en `X-Media-Title` codificado como URI |
| Editar | PATCH `/api/admin/media/{id}` |
| Archivar | POST `/api/admin/media/{id}/archive` |
| Reproducir, leer metadatos HTTP o abrir imagen | GET / HEAD `/api/media/{id}` |
| Primera página de PDF | GET `/api/media/{id}?preview=1` |

La sesión, contraseña personal y rol ADMIN se verifican antes de servir archivos y metadatos. El acceso de participantes se limita a recursos asociados a cursos publicados; consulta la [guía de formación](TRAINING.md). Los recursos institucionales de la Fase 5 mantienen su política. Las mutaciones validan origen y cuotas. Los archivos se sirven con un MIME fijo y `nosniff`. Los PDFs originales se descargan como adjuntos.

La entrega local soporta 200 y rangos simples con 206 y `Content-Range`. Admite rangos cerrados, de final abierto y de sufijo, y responde 416 con `bytes */tamaño` si el intervalo es inválido o múltiple. Cada flujo usa bloques de lectura de 64 KiB y cierra su descriptor al finalizar o desconectarse. Esta ruta usa Pages API para conservar `Content-Length` en las respuestas transmitidas. Con un proxy inverso, comprueba que permita el tamaño de carga configurado, transmita las solicitudes sin almacenarlas enteras y preserve los encabezados de rango. [HTTP Range](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Range_requests) · [Next.js API Routes](https://nextjs.org/docs/pages/building-your-application/routing/api-routes)

Los proveedores externos se guardan como proveedor e identificador. El navegador genera el reproductor desde plantillas fijas de YouTube sin cookies y Vimeo con DNT, tras pulsar **Cargar reproductor**. El servidor evita descargar medios o consultar enlaces introducidos por administradores. Un vídeo público o no listado conserva la política del proveedor. Las restricciones de inserción son ajenas al portal y pueden exigir abrir el vídeo en el sitio externo. La aprobación institucional de los proveedores queda pendiente. [Modo de privacidad de YouTube](https://support.google.com/youtube/answer/171780) · [Parámetros de Vimeo Player](https://help.vimeo.com/hc/en-us/articles/12426260232977-About-Player-Parameters)

## Comprobaciones

Con Node 24, PostgreSQL y las herramientas descritas disponibles, ejecuta `npm run db:migrate`, `npm run build -- --webpack` y `HECHOS_VISUAL_TEST=1 npm run test:integration`. El recorrido usa datos ficticios, Chrome y un directorio aislado. Ocho descargas simultáneas de rangos pequeños verifican concurrencia acotada en loopback. La infraestructura representativa, la carga equivalente a 40 usuarios y la revisión completa con ayudas técnicas requieren una evaluación posterior. [Estado de desarrollo](DEVELOPMENT_STATUS.md)
