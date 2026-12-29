# Fase 12.3.1 · aceptación

Estado: implementación parcial y segura; el criterio de consulta de documentos publicados autorizados **no está satisfecho** porque no existe aún un mecanismo verificable de autorización y publicación. No se declara cumplimiento jurídico ni aprobación institucional.

| Criterio | Estado y evidencia |
|---|---|
| Ruta, navegación y derechos | `/cuenta/privacidad` y enlace en el menú de cuenta; derechos sujetos a condiciones, contacto general identificado como tal. |
| Acceso | Página y servicio verifican sesión activa y cambio de contraseña; pruebas de participante, administrador y anónimo. |
| No exponer borradores | El servicio no lee ni devuelve documentos; pruebas con estados DRAFT, IN_REVIEW, APPROVED y PUBLISHED simulados y cadenas privadas. |
| Publicado autorizado | Pendiente: los campos existentes no prueban autoridad institucional. Incluso el registro PUBLISHED de prueba permanece oculto; no se ha probado un flujo autorizado real inexistente. |
| Error de consulta de documentos | Pendiente: no existe consulta habilitada para provocar ese error. El componente de error genérico se prueba unitariamente. |
| Migración | `prisma migrate status` en modo lectura confirmó pendiente `202612240001_legal_documents` en la base habitual; no se aplicó. En pruebas se aplicaron las 11 migraciones a bases nuevas y se verificó la migración incremental. |
| Legal | Sin política aprobada, sin formularios de derechos ni consentimiento ficticio. La revisión y aprobación institucional siguen pendientes. |

## Validación

Con Node 24.24.0 (`PATH=/tmp/hechos-node24/node_modules/.bin:$PATH`, `node /usr/bin/npm`):

| Comando | Resultado |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run db:validate` | Aprobados. |
| `npm test` | 16 archivos y 104 pruebas unitarias aprobadas. |
| `npm run build -- --webpack` | Aprobado; `/tmp/hechos-1231-build-final3.log`. |
| `HECHOS_TEST_DATABASE_URL=<aislada> HECHOS_VISUAL_TEST=1 npm run test:integration` | 92 pruebas aprobadas, ninguna omitida; 11 recorridos de navegador. Log `/tmp/hechos-1231-regression.log`. |
| Grupo L | 2 pruebas aprobadas; los cuatro estados sintéticos permanecen ocultos, navegación de teclado y cuatro auditorías axe en 375/1440, claro/oscuro. Capturas `/tmp/hechos-1231-last-shots`. |
| `git diff --check` | Aprobado para cambios rastreados; no incluye archivos no rastreados. |

El primer recorrido visual esperaba un pie de página aun cuando la configuración no lo proporciona; se corrigió la aserción para verificar ausencia de duplicados. Axe detectó enlaces no diferenciados visualmente y se añadieron subrayados. La primera regresión detectó solapamiento de marca y tema a 375 px; se ajustó la cabecera solo en el portal y se repitió la regresión con éxito. El fixture PUBLISHED de prueba incluye campos de aprobación sintéticos pero no demuestra autorización institucional y, correctamente, no es visible. La revisión de error se limita al componente genérico renderizado; no se simuló un error de consulta legal porque el servicio no consulta documentos hasta implementar autorización verificable. Tampoco se probó una publicación autorizada real, que no existe en el flujo actual.

Se verificaron migraciones incrementales con datos ficticios en PostgreSQL `127.0.0.1:55432` y correo de prueba en `127.0.0.2`. La base habitual solo se consultó con `prisma migrate status`; no se aplicaron cambios. La prueba de concurrencia legal emitió una advertencia de deprecación de `pg` ya registrada en 12.2. Las pruebas axe y Chrome no sustituyen una revisión manual completa de accesibilidad.

**Conclusión:** las verificaciones ejecutadas pasan, pero la Fase 12.3.1 no alcanza su criterio completo mientras no exista y se pruebe una consulta que entregue únicamente versiones publicadas por una autoridad institucional verificable. La aprobación jurídica permanece pendiente y no se inició 12.3.2.

## Continuación 12.3.1-A

Se han añadido reglas preliminares y pruebas unitarias de facultades, vigencia y autoverificación. No están conectadas a la persistencia, al flujo de publicación ni a la consulta del participante. Por tanto, el criterio de consulta autorizada sigue pendiente y los bloqueos existentes permanecen activos. Véase [autorización institucional](INSTITUTIONAL_AUTHORIZATION.md).

## Continuación 12.3.1-B

Se ha implementado un flujo de designaciones, revisión, aprobación, autorización, publicación y retirada con pruebas mediante datos ficticios aislados. El portal consulta únicamente la cadena válida de una versión publicada sin retirada; los mandatos reales y textos jurídicos siguen sin aprobar. Consultar [autorización institucional](INSTITUTIONAL_AUTHORIZATION.md) para el procedimiento y sus límites. La evidencia de validación de la ejecución figura en ese documento y en el estado de desarrollo.

**Validación técnica de 12.3.1-B:** 106 unitarias y 94 de integración aprobadas, build y comprobaciones de esquema y código correctos; grupo visual de autoridad repetido después del último ajuste de interfaz. La consulta de publicación autorizada se probó con mandatos ficticios y tras reinicio. La revisión jurídica, las designaciones reales, la separación de funciones y la aplicación autorizada de migraciones siguen pendientes. Evidencias y límites: [autorización institucional](INSTITUTIONAL_AUTHORIZATION.md).
