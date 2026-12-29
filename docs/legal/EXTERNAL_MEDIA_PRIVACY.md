# Privacidad de reproductores externos · Fase 12.3.3

El código anterior permitía, tras un clic, crear un iframe de `youtube-nocookie.com` o `player.vimeo.com`; para progreso podía cargar `youtube.com/iframe_api` o el SDK de Vimeo. Un clic en «Cargar reproductor» no aporta por sí solo la información ni demuestra la autorización necesaria para cualquier acceso al dispositivo o tratamiento posterior. Las modalidades `nocookie` y `dnt=1` tampoco demuestran por sí solas ausencia de operaciones sujetas a la norma.

Como no existe texto informativo específico aprobado ni autorización institucional para una finalidad real, `ExternalVideo` presenta un marcador local, sin iframe, scripts de proveedor ni botón o enlace de activación. La regla afecta a la formación y a la vista previa administrativa; `frame-src 'self'` aporta una barrera adicional para marcos externos. El catálogo, identificadores y datos de recursos permanecen en la base; no se descargan contenidos. Los vídeos locales y documentos disponibles mantienen su funcionamiento.

**Impacto:** una lección que solo tenga vídeo externo puede quedar incompleta o sin vía de avance. La persona puede consultar materiales ya asociados y contactar con la asociación, pero no se ha verificado que exista una alternativa equivalente para cada curso. Debe revisarse cada curso afectado y ofrecerse una alternativa autorizada y accesible antes de exigir su finalización. No se inventa una alternativa ni se marca completada la formación.

## Arquitectura pendiente para una eventual activación

Antes de activar un proveedor, la asociación debe aprobar información específica y sus versiones, identificar proveedores y finalidades, evaluar artículo 22.2 LSSI y la base de los tratamientos posteriores, contratos y transferencias. Diseñar decisiones separadas cuando corresponda, igualdad de acceso entre aceptar y rechazar y una alternativa proporcionada. El motor de 12.3.2 mantiene su catálogo real cerrado: `approvedAt` o un clic no son por sí solos prueba de aprobación institucional o consentimiento válido.

La futura integración debe validar la decisión de la sesión en el servidor, vincular el texto aprobado a la decisión específica, evitar preconexiones y recursos remotos antes de habilitar, desmontar iframes y SDK al retirar, sincronizar pestañas y volver a comprobar ante carreras, recargas y cambio de versión. Debe distinguir la autorización de acceso o almacenamiento en el dispositivo de la base del tratamiento personal posterior. No es posible retirar los datos ya transmitidos a un tercero. Mientras esto no esté implementado y probado, no existen opciones de aceptación o retirada de reproductores en la interfaz.

No se declara que YouTube o Vimeo usen una cookie concreta ni que su funcionamiento sea idéntico en todas las regiones: no se han examinado respuestas reales de los proveedores tras activación. [Auditoría y fuentes](COOKIE_AUDIT.md).

## Avance 12.3.3-A

Se ha añadido un inventario administrativo y una barrera de publicación para dependencias externas sin recorrido viable; no se despublica contenido existente. La revisión de equivalencia y el mecanismo para registrar una alternativa verificable continúan pendientes. El reproductor sigue cerrado: no se han conectado finalidades específicas ni implementado aceptación, rechazo y retirada de proveedor, incluso en pruebas ficticias. La prueba genérica del motor de consentimiento no acredita ese flujo. [Informe de continuidad](EXTERNAL_MEDIA_CONTINUITY.md).

El marcador expone únicamente los estados técnicos `BLOQUEADO` (identificador o proveedor inválido) e `INFORMACION_PENDIENTE` (proveedor válido sin vía jurídica activada). No se han implementado estados de elección, autorización, carga, error remoto ni retirada para proveedores.
