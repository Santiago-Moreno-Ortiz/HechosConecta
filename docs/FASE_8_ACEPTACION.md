# Fase 8 MVP: matriz definitiva de aceptación

## Alcance acordado

El MVP de Hechos Conecta ofrece administración de cursos y lecciones, reproducción de medios existentes, un enlace externo HTTPS por lección y un historial individual. El administrador configura el enlace desde la edición normal de la lección. El participante ve el video dentro del aplicativo y puede abrir el cuestionario en otra pestaña sin esperar al 95 % de reproducción. Abrirlo no acredita entrega ni aprobación. La evaluación interna, sus intentos y la calificación automática se reservan para la segunda versión.

Los estados siguientes describen únicamente evidencia registrada. «Aprobado» significa que el caso citado se ejecutó; no es una certificación general de WCAG, una aprobación institucional ni una prueba contra proveedores reales.

| Nº | Criterio del MVP | Estado | Evidencia o pendiente |
|---:|---|---|---|
| 1 | Crear cursos y lecciones desde la administración | Aprobado | `tests/media.integration.test.ts`: gestión de curso/lección; recorrido de formación en Chrome. |
| 2 | Editar cursos y lecciones | Aprobado | `tests/training-mvp.integration.test.ts`: edición por API en PostgreSQL aislado; Chrome de formación editó lección, guardó y recargó el formulario. |
| 3 | Asociar video local desde biblioteca | Aprobado | Regresión multimedia: MP4 H.264/AAC sintético, autorización y reproducción real en Chrome. |
| 4 | Asociar video YouTube/Vimeo desde biblioteca | Aprobado con límite | API y reproductores simulados en Chrome verificaron integración. La reproducción con proveedores reales queda pendiente. |
| 5 | Configurar enlace HTTPS externo en una lección | Aprobado | Prueba HTTP `guarda, previsualiza, publica, modifica y elimina enlaces...`; estado de PostgreSQL consultado. |
| 6 | Editar URL y texto de botón | Aprobado | Prueba API y Chrome: edición de ambos campos y recuperación después de recarga. |
| 7 | Eliminar enlace y persistirlo | Aprobado | API escribió `null`; lectura directa de fila confirmó URL y etiqueta nulas. |
| 8 | Rechazar URL no HTTPS, credenciales o caracteres peligrosos | Aprobado | `tests/training-mvp.test.ts` y prueba HTTP MVP. Rechaza javascript/data/HTTP, credenciales, HTML y separadores inválidos. |
| 9 | Previsualizar enlace y botón como administración | Aprobado | `tests/training-mvp.integration.test.ts` consultó la vista previa; recorrido Chrome comprobó el enlace visible. |
| 10 | Mostrar cuestionario final a participante autorizado | Aprobado | Prueba HTTP autenticada y Chrome en página de curso. |
| 11 | Abrir enlace en pestaña nueva con aislamiento de opener | Aprobado, destino simulado | Chrome verificó `target=_blank`, `noopener noreferrer`, `no-referrer`, URL y `window.opener === null`; no contactó proveedor real. |
| 12 | Abrir cuestionario sin regla de 95 % | Aprobado | Enlace renderizado independientemente de progreso; publicación sin cuestionario interno pasó por API. |
| 13 | No presentar apertura como entrega/aprobación | Aprobado por contrato | UI y documentación dicen que entrega/notas no vuelven a Hechos Conecta. No se registra apertura. |
| 14 | Seguimiento, posición y reanudación MP4 local | Aprobado | `scripts/test-training-browser.mjs`: Chrome reprodujo MP4 sintético, guardó pausa, recargó y reanudó; prueba de reinicio. |
| 15 | Seguimiento de YouTube/Vimeo | Parcial | Eventos/adaptadores y error simulados; sin conexión real. Posición/rangos comunicados por navegador son no verificados. |
| 16 | Historial individual de curso y lección | Aprobado | `tests/training-mvp.integration.test.ts`: titularidad, paginación, porcentaje, posición, fecha, continuación, archivo y sustitución. |
| 17 | Aislamiento entre usuarios | Aprobado | Historia y operaciones formativas con participante distinto no devuelven datos ajenos; pruebas HTTP aisladas. |
| 18 | Permisos administrativos y de participante | Aprobado | Pruebas HTTP: sesión, rol, origen y acceso autenticado a contenido. |
| 19 | Auditoría de configuración del enlace | Aprobado | Tres modificaciones produjeron eventos `training.lesson-updated` verificados en PostgreSQL. |
| 20 | Enlace e historial persisten tras reinicio | Aprobado | `tests/assessments-restart.integration.test.ts`, posterior a restart de Next; verifica URL e intervalos/posición. |
| 21 | Aplicar paleta institucional al borrador desde Personalización | Aprobado | Chrome pulsó el preset y comprobó `#69B2E6`, `#17628F` y `#EAF5FC` en la base aislada. |
| 22 | Publicar nueva paleta y conservar la personalización previa hasta publicar | Aprobado en entorno aislado | Chrome previsualizó claro/oscuro, publicó, recargó y comprobó persistencia. La base y almacenamiento eran temporales; la instalación habitual no se modificó. |
| 23 | Paleta, ambos temas, logos y decoración de login | Aprobado para las pantallas recorridas | Chrome cargó isotipo celeste original en claro y PNG derivado azul oscuro/blanco en oscuro, con proporción contenida. Axe no encontró incidencias en las páginas recorridas. Esto no es una declaración global de conformidad WCAG. |
| 24 | Mantener publicación de cursos sin evaluación interna | Aprobado | API HTTP MVP publicó un curso con enlace externo y sin versiones de cuestionario interno. |
| 25 | Conservar datos y migraciones previas | Aprobado | Nueve migraciones aplicadas. Script aislado comparó registros de diez tablas, incluida personalización y datos de evaluación anteriores, antes/después de migración MVP. |
| 26 | Integración visual adaptable en claro/oscuro y móvil/escritorio | Aprobado para recorrido probado | Chrome comprobó identidad, administración, personalización, multimedia, `/inicio`, catálogo, reproductor e historial. Formación y portal participante se revisaron a 375/1440 px en ambos temas; el recorrido de identidad comprobó seis anchuras. No supone auditoría manual integral. |
| 27 | Pruebas contra proveedores externos reales | Pendiente | No se ejecutaron; los destinos y reproductores externos fueron simulados/interceptados. |
| 28 | Cuestionario interno, intentos y calificación automática | No aplicable al MVP; versión 2 | Backend y migraciones se conservan. No se consideran requisito ni resultado académico oficial del MVP. |
| 29 | Revisión manual y aprobación de cuestionarios | No aplicable al MVP; versión 2 | No forma parte del flujo externo; Hechos Conecta no recibe respuestas o notas. |

## Evidencia técnica registrada

La ejecución acumulada previa incluyó 74 unitarias, 62 integraciones y 63 auditorías axe. En la revisión visual final se ejecutaron A (30 pruebas, 39 axe), B (29, 39), C (7, 7), D (17, 25) y E (21 aprobadas, una prueba de biblioteca omitida intencionalmente; formación/participante en Chrome). A y B comparten recorrido de identidad y no son casos únicos sumables. Se registraron además `npm run typecheck`, ESLint, build Webpack y `git diff --check` correctos. Los grupos usaron bases y almacenamiento aislados. Chrome interceptó proveedores externos; no hubo prueba real contra sus servicios. Prisma tenía nueve migraciones aplicadas y ninguna pendiente en la validación documentada.

El log de la suite MVP está en `/tmp/hechos-mvp-integration.log`; las capturas temporales de esa ejecución están en `/tmp/hechos-mvp-shots`. Las capturas de la revisión visual están en `/tmp/hechos-visual-group-A` a `/tmp/hechos-visual-group-E`. La comprobación aislada de conservación está descrita en `scripts/test-assessment-migration.mjs`. Las capturas regeneradas dentro de `docs/screenshots` son cambios locales anteriores y no se incorporan al cierre.

## Funcionalidades internas de la versión 2

Las pruebas anteriores de constructor/API administrativa de cuestionarios, versiones, respuestas, intentos y calificación continúan como evidencia técnica histórica de backend. No son criterios del MVP, no deben usarse para afirmar que existe un constructor o experiencia final completos y no convierten la apertura de un enlace externo en un resultado. Véase [ASSESSMENTS.md](ASSESSMENTS.md).
