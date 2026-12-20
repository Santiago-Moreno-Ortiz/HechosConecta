# Fase 9.2 · Matriz de aceptación

**Alcance:** portal autenticado de ofertas laborales. Estados: **Verificado** tiene evidencia ejecutada; **Pendiente** no cuenta todavía con comprobación suficiente; **Fuera de alcance** no corresponde a esta fase.

| # | Criterio | Estado | Evidencia |
|---:| --- | --- | --- |
| 1 | Catálogo muestra ofertas publicadas y vigentes | Verificado | `tests/employment.integration.test.ts`, caso de catálogo público: inserta ofertas publicadas, vencidas, borrador y archivada; comprueba exclusión de estas últimas. |
| 2 | Búsqueda por puesto, organización y ubicación | Verificado | Integración HTTP consulta los tres campos en `/empleo?q=`. |
| 3 | Filtros de modalidad y jornada | Verificado | Integración combina ambos filtros con ofertas de PostgreSQL. Chrome completa la búsqueda y selección de filtros. |
| 4 | Orden por publicación y paginación de servidor | Verificado | Integración solicita páginas 2 y orden antiguo; el catálogo selecciona 12 registros por página en PostgreSQL. |
| 5 | Detalle muestra información completa de la oferta disponible | Verificado | Prueba HTTP comprueba organización, ubicación, modalidad/jornada, contrato, descripción, requisitos, beneficios, fecha límite y URL. |
| 6 | ID directo no expone ofertas borrador, archivadas, vencidas o inexistentes | Verificado | La consulta de detalle repite filtros de estado/fecha; integración confirma que los documentos no incluyen información ni enlace de postulación para IDs bloqueados. Next puede transmitir estado HTTP 200 antes de resolver una página dinámica; se valida ausencia de contenido protegido. |
| 7 | Rutas requieren sesión, cuenta habilitada y cambio de contraseña | Verificado | Prueba comprueba redirección anónima y redirección al cambio de contraseña cuando está pendiente. La prueba administrativa de regresión cubre rol y permiso. |
| 8 | Postulación externa segura | Verificado | Chrome verifica `target=_blank`, `rel=noopener noreferrer`, `referrerPolicy=no-referrer`, `window.opener === null` y referer ausente. El destino se simuló en `jobs.example.test`. |
| 9 | No se envían datos personales ni se registra candidatura al abrir | Verificado | Mensaje visible en detalle e integración HTTP; no existe operación de candidatura en este alcance. |
| 10 | Menú participante conserva Formación e Historial e incorpora Empleo | Verificado | Chrome inicia sesión y abre Empleo mediante la navegación. Código de navegación conserva los otros destinos. |
| 11 | Catálogo responde a filtros sin resultados | Verificado | Integración comprueba el estado vacío y su mensaje. |
| 12 | Tema claro/oscuro, móvil/escritorio y axe | Verificado | Chrome catálogo y detalle en 375 y 1440 px, claro y oscuro; 8 auditorías axe sin incidencias ni desbordamiento horizontal. No equivale a evaluación manual WCAG integral. |
| 13 | Persistencia tras reiniciar | Verificado para el modelo de ofertas | La Fase 9.1 verificó persistencia/reinicio de `EmploymentOffer`; esta fase no modifica la base ni añade migración. |
| 14 | Recorrido Chrome integrado de administrador y participante, desaparición tras retirar/archivar | Verificado en Fase 9.3 | El mismo participante vio el detalle publicado; al retirarla desaparecieron la tarjeta y el acceso de postulación; después del archivo tampoco se renderizó información sensible. |
| 15 | Validación Prisma, TypeScript, ESLint y build Webpack de esta revisión | Verificado | `npm run db:validate`, `npm run typecheck`, `npm run lint` y `npm run build -- --webpack` completados correctamente. |
| 16 | Suite integral de integración y regresión de módulos anteriores | Verificado | `npm run test:integration`: 67 pruebas aprobadas, 6 verificaciones de navegador omitidas en modo no visual; 6 pruebas de reinicio aprobadas. El grupo F visual separado pasó 6/6. |
| 17 | `git diff --check` final | Verificado | Ejecutado después de los cambios documentales y de pruebas; sin salida ni errores. |
| 18 | Candidaturas internas, carga de CV, seguimiento de candidatos y correo | Fuera de alcance | No se implementan en 9.2. |

## Evidencia ejecutada

- `npm test`: 85 pruebas unitarias aprobadas.
- Grupo de integración F con PostgreSQL aislado: 6 pruebas aprobadas; aplicó las diez migraciones desde cero y confirmó conservación de filas previas en la prueba de migración del runner.
- Chrome real: integración administrativa regresiva y recorrido participante completo; catálogo y detalle en 375/1440 px, claro/oscuro; 8 auditorías axe del portal sin incidencias.
- Build de producción con Webpack: aprobado; incluye `/empleo` y `/empleo/[id]`.
- El enlace de postulación usó destino ficticio interceptado. No se realizó una postulación real ni se contactó a un proveedor externo.

## Revalidación integrada · Fase 9.3

Chrome recorrió el estado de la oferta desde una sesión administrativa y otra participante en el entorno aislado. El participante pudo consultar la publicación, y dejó de verla al retirarse; el detalle archivado no mostró datos de la oferta ni enlace. Se verificó el primer foco de acceso al contenido y que Tab/Enter enfocan y activan la confirmación de retirada. La limitación de HTTP status por streaming Next está documentada en [EMPLOYMENT.md](EMPLOYMENT.md).
