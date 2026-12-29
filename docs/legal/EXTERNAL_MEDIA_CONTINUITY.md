# Continuidad de formación con vídeo externo · Fase 12.3.3-A

## Alcance y clasificación

No se ha consultado la base habitual, información de participantes ni el contenido de cursos reales. El inventario reproducible se obtiene con una sesión administrativa autorizada mediante `GET /api/admin/formacion/continuidad`; devuelve únicamente identificadores de curso y lección, estado, proveedor, número de documentos y clasificación técnica. No consulta progreso, cuentas ni resultados. El panel `/admin/formacion` utiliza los datos de cursos ya disponibles para señalar títulos y acciones. El informe no se publica ni es accesible a participantes.

El esquema actual admite **un solo vídeo** por lección, por lo que no puede registrar simultáneamente uno externo y otro local como alternativas. `EXTERNAL_WITHOUT_ALTERNATIVE` significa que no hay documentos asociados; `EXTERNAL_WITH_UNVERIFIED_DOCUMENTS` significa que hay documentos, pero no hay un mecanismo de validación de equivalencia ni un recorrido de progreso documental para una lección que tiene vídeo. No se clasifican documentos como equivalentes por su mera presencia. Una lección sin dependencia externa puede ser documental o usar su vídeo principal local; eso no prueba que sea equivalente a otra.

La publicación desde borrador rechaza cualquier lección con vídeo externo mientras no exista un recorrido de finalización viable implementado; adjuntar un PDF no elude el control. Se puede sustituir el vídeo por uno local o transformar la lección en documental tras una revisión docente, pero la aplicación no certifica equivalencia. El informe incluye cursos existentes publicados, borradores y archivados sin cambiar su estado. Los registros y resultados históricos se conservan.

El marcador de la persona participante indica que el vídeo no puede completarse y que el material asociado no tiene equivalencia acreditada. La vía disponible hoy es solicitar una alternativa a la asociación; no se ha demostrado un procedimiento de resolución ni una alternativa equivalente para cada curso. Se requiere revisión humana de derechos de contenido, accesibilidad y equivalencia antes de cambiar lecciones existentes. No se descargan vídeos ni se confirman lecturas o finalizaciones automáticamente.

## Validación y pendientes

Los casos de prueba usan cursos, recursos y progreso ficticios en PostgreSQL aislado. Los identificadores y títulos reales no se han consultado. Hasta que exista un modelo fiable de alternativa validada y la asociación revise los cursos afectados, las categorías “vídeo local alternativo” y “material equivalente” no se pueden acreditar automáticamente. La aceptación de continuidad formativa permanece pendiente.

## Evidencia de la ejecución

Con Node 24.24.0: 114 pruebas unitarias aprobadas; TypeScript, ESLint, Prisma y build correctos (`/tmp/hechos-1233a-build-final.log`); `git diff --check` correcto para archivos rastreados. El grupo O de continuidad pasó en PostgreSQL aislado (`/tmp/hechos-1233a-continuity-final.log`). El grupo E final pasó 21 pruebas y omitió una por selección de grupo; incluyó Chrome, axe y observación de red (`/tmp/hechos-1233a-media-final.log`, capturas y registro en `/tmp/hechos-1233a-final-shots`). No se contactaron proveedores reales.

La integración completa anterior falló en la suite multimedia: una referencia ficticia mantenía accesible un vídeo y axe detectó el enlace del informe sin subrayar (`/tmp/hechos-1233a-regression.log`). Se corrigieron ambos problemas y se repitió con éxito el grupo E, pero **no se ha vuelto a ejecutar la integración completa** tras esas correcciones. El flujo de consentimiento por proveedor no se ha implementado ni probado. No hay migraciones nuevas ni modificaciones de la base habitual.
