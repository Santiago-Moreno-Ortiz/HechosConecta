# Cuestionarios del MVP y sistema interno futuro

## Alcance MVP (diciembre 2026)

Para entregar el MVP, la Asociación Hechos usa sus cuestionarios existentes en servicios externos. Administración configura en cada lección un enlace HTTPS y, opcionalmente, el nombre del botón. El participante abre **Responder cuestionario** en una pestaña nueva, después de ver el contenido. Este botón no está condicionado al umbral del 95 %. Hechos Conecta no recibe confirmación de envío, respuestas ni notas; abrir el enlace no significa que el cuestionario se haya entregado o aprobado.

El editor permanece dentro de **Administración → Formación → lección**. El enlace puede editarse o eliminarse dejando el campo vacío. La previsualización administrativa muestra el destino y el botón. El servidor valida HTTPS, host, credenciales y caracteres; PostgreSQL aplica restricciones básicas. No se hace fetch al destino, no se admiten HTML ni iframes del administrador. Se aplica `noopener noreferrer` y `no-referrer` al abrir la nueva pestaña.

Las tablas `Questionnaire`, versiones, preguntas, opciones, intentos, respuestas y revisiones siguen conservadas para una versión posterior. Las rutas de cuestionarios internos ya existentes quedan fuera de la navegación del MVP. No se exige cuestionario interno para publicar cursos.

## Historial MVP

`/historial` muestra, en páginas de 20, actividad de lecciones propia derivada de `LessonProgress`: curso iniciado, vídeo o documento, cobertura disponible, última posición y último acceso. «Continuar lección» solo aparece si el curso y el contenido actual siguen publicados y autorizados. Las referencias de medios sustituidos y cursos archivados se muestran como historia y no se pueden reproducir desde el enlace de continuación. No guardamos un evento al abrir el cuestionario externo: no es una señal fiable de entrega, y el proveedor no devuelve resultados a este sistema.

## API administrativa de cursos

`POST /api/admin/formacion/cursos/{courseId}/lecciones` crea una lección. `POST /api/admin/formacion/cursos/{courseId}/lecciones/{lessonId}` la actualiza. El cuerpo de la lección admite `title`, `description`, `videoId`, `documentIds`, `externalQuestionnaireUrl` (HTTPS o `null`) y `externalQuestionnaireLabel` (1–80 caracteres o `null`). Omitir los dos últimos campos mantiene compatibilidad con formularios de fases anteriores. Para borrar la URL se envía `null`; al borrarla el nombre se limpia. Se requiere cuenta administrativa activa, contraseña personal y origen del proyecto; cada cambio produce un evento `training.lesson-created` o `training.lesson-updated`.

Cursos y lecciones siguen utilizando los estados y controles de autorización de la Fase 7. Vídeos locales o externos se seleccionan desde la biblioteca multimedia existente. La asociación externa del video no autoriza iframes propios ni descargas del servidor.

## Restricciones de los proveedores

YouTube/Vimeo sirven sus propias páginas externas. La duración y las señales del navegador dependen del reproductor del proveedor. YouTube no aporta rangos fiables de cobertura en la integración actual; las señales de Vimeo y su duración tampoco se verifican desde servidor. El progreso externo se identifica como no verificado y no acredita atención. La autorización institucional y revisión de privacidad siguen pendientes. Los dos cuestionarios actualmente utilizados por la asociación deben cargarse desde administración; no se inventaron ni registraron sus enlaces en el repositorio.

## Evaluación interna conservada para la versión 2

Lo siguiente documenta el backend desarrollado antes del cambio de alcance. No forma parte del flujo ni de los criterios del MVP actual. No se debe interpretar como constructor visual o experiencia final listos para participantes.

La migración `202612200001_assessments` añade cuestionarios asociados a lecciones, versiones numeradas, preguntas y opciones. La base impide editar versiones publicadas. El backend administrativo acepta los cuatro tipos (`SINGLE`, `MULTIPLE`, `TRUE_FALSE`, `OPEN`) y audita publicación y cambios. El backend 8.3A conserva intentos vinculados a versiones, respuestas, calificación determinista de preguntas cerradas y estados pendientes de revisión manual. No existe el constructor visual ni la pantalla integral de resolución/revisión. Estos endpoints permanecen fuera de la navegación; el acceso deberá restringirse o retirarse de rutas públicas si antes de lanzar el MVP se requiere aislamiento estricto.

Los contratos antiguos de intentos y la descripción de sus pruebas se mantienen en el historial Git y en los archivos de implementación. Para este MVP, la única configuración oficial es el enlace externo descrito arriba; el portal no recibe ni declara una puntuación oficial de la Asociación.
