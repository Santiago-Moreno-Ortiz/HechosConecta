# Aceptación Fase 12.3.3

**Estado: parcial; no cerrar técnicamente.** YouTube y Vimeo permanecen bloqueados porque no hay información específica aprobada. Los cursos que dependan solo de ellos pueden quedar incompletos y todavía no se ha comprobado una alternativa para todos. No se publicaron políticas ni se habilitaron consentimientos reales.

| Criterio | Resultado y límites |
| --- | --- |
| Inventario | Observación real limitada de HTTP, cookies y almacenamiento en Chrome con cuentas ficticias y navegador limpio; [detalle y clasificación](COOKIE_AUDIT.md). No se han verificado DNS a nivel de sistema, todos los recorridos ni el comportamiento real de terceros después de activar. |
| Bloqueo inicial | Sin iframe ni SDK de vídeo externo en el componente; CSP `frame-src 'self'`; pantalla informativa y contacto/otros materiales. |
| Acceso a cursos | Vídeo local y navegación verificados; no se ha garantizado alternativa equivalente ni finalización de lecciones exclusivamente externas. |
| Aceptación, rechazo y retirada | No existen opciones reales aprobadas ni un flujo de vídeo que pueda activarse. Las pruebas de aceptación, retirada, sincronización entre pestañas, carrera entre retirada y carga, caducidad y error del proveedor **no se han ejecutado** para reproductores. El motor genérico de la fase anterior no demuestra por sí mismo esos controles. |
| Proveedor real | No se ha contactado a YouTube ni Vimeo; no se han obtenido sus cookies ni se ha probado su comportamiento tras autorización. |
| Jurídico | Bases, textos, facultades, transferencias y alternativas pendientes de la entidad. No se declara conformidad. |

No se creó ninguna migración nueva y no se aplicaron migraciones a la base habitual. Véase [medios externos](EXTERNAL_MEDIA_PRIVACY.md).

## Evidencia ejecutada

Con Node 24.24.0 (`PATH=/tmp/hechos-node24/node_modules/.bin:$PATH` y `node /usr/bin/npm`):

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run db:validate` | Correctos. |
| `npm test` | 110 pruebas unitarias aprobadas. |
| `npm run build -- --webpack` | Correcto; `/tmp/hechos-1233-build-final.log`. |
| `HECHOS_TEST_DATABASE_URL=<aislada> HECHOS_CONSENT_TEST=1 HECHOS_VISUAL_TEST=1 npm run test:integration` | 96 pruebas aprobadas, incluidas regresión y reinicio; `/tmp/hechos-1233-regression.log`. Esta ejecución precedió al último enlace local del marcador, probado en el grupo E final. |
| Mismo comando con `HECHOS_VISUAL_GROUP=E` | 21 pruebas aprobadas y una omitida por selección de grupo; la prueba de navegador omitida corresponde a la biblioteca multimedia y pasó en la ejecución integral. Marcadores YouTube/Vimeo, navegación, recarga, segunda pestaña, dos cursos, teclado, tamaños, temas, axe y red HTTP sin respuestas simuladas de proveedores; `/tmp/hechos-1233-network-final.log`. |
| Observación | `/tmp/hechos-1233-network-final/privacy-network-observation.json`; no se guardaron valores de cookies. |
| `git diff --check` | Correcto para cambios rastreados; no cubre archivos no rastreados. |

La prueba de consentimiento genérico ficticio de 12.3.2 sigue pasando en la regresión, pero **no** activa ni valida reproductores externos. Se observaron trazas de error deliberadas de las pruebas existentes de caída de base aislada. No se han probado aceptación, rechazo, retirada, caducidad o carreras de activación de proveedores porque ese flujo no existe aún. Las verificaciones automáticas no equivalen a una evaluación manual completa de accesibilidad.

## Avance 12.3.3-A

El panel y `GET /api/admin/formacion/continuidad` identifican dependencias externas sin datos de participantes. La publicación desde borrador se bloquea cuando alguna lección depende de un vídeo externo, incluso con PDF sin equivalencia comprobada; los cursos ya publicados no se modifican. La asociación todavía debe analizar el informe y comprobar alternativas reales. No se ha implementado ni probado una autorización/rechazo/retirada vinculada a un reproductor; el criterio técnico sigue pendiente y la fase no puede cerrarse. [Detalle](EXTERNAL_MEDIA_CONTINUITY.md).
