# Fase 9.1 · Matriz de aceptación

Estados: **Implementado** describe código presente; **Verificado** requiere evidencia ejecutada en esta revisión; **Pendiente** aún no tiene evidencia; **Fuera de alcance** no forma parte de Fase 9.1.

| # | Criterio | Estado | Evidencia |
|---:| --- | --- | --- |
| 1 | Migración Prisma incremental para ofertas y relación de administrador | Verificado | `migrate deploy` aplicó la migración 10 localmente (9→10) y en base temporal; estado final: esquema actualizado. |
| 2 | Campos, estados, fechas UTC e índices definidos | Verificado | `prisma validate`, generación y migración completadas; enums y restricciones en `schema.prisma` y SQL. |
| 3 | Alta de borradores persistente | Verificado | Prueba HTTP creó y consultó fila `DRAFT` con administrador responsable. |
| 4 | Consulta individual y listado | Verificado | Pruebas HTTP autenticadas de lista y detalle. |
| 5 | Edición de ofertas borrador/publicada | Verificado | HTTP editó un borrador y una publicación; rechaza archivada. |
| 6 | Publicación, retirada y archivado con transacción y auditoría | Verificado | Recorrido HTTP y auditoría; doble publicación concurrente da un éxito y un conflicto. |
| 7 | Modalidad, jornada y campos opcionales | Verificado | Unitarias y API aceptan campos opcionales nulos y validan enums. |
| 8 | URL HTTPS validada; rechazo de esquemas peligrosos/credenciales | Verificado | Unitarias y HTTP rechazan HTTP, javascript, credenciales y HTML. |
| 9 | No se hacen solicitudes servidoras a URL de postulación | Verificado por inspección | Guardado y previsualización usan URL suministrada; no hay cliente HTTP servidor hacia el destino. Chrome confirmó que solo el enlace se muestra y abre por acción. |
| 10 | Búsqueda, filtros, orden y paginación desde servidor | Verificado | HTTP consultó 21 filas, filtros combinados, orden alfabético y página 2/20 en PostgreSQL. |
| 11 | Sesión, rol, cuenta activa y cambio de contraseña comprobados | Verificado | HTTP rechazó anónimo (401), participante (403) y ADMIN con contraseña temporal (403). |
| 12 | Operaciones administrativas auditadas sin duplicar contenido | Verificado | La integración comprobó siete eventos para el flujo completo y acceso a metadata sin descripción. |
| 13 | Ruta de interfaz y acceso de navegación | Verificado | Chrome autenticó cuenta ADMIN y abrió `/admin/empleo` desde su navegación. |
| 14 | Crear, editar y guardar borrador con formularios accesibles | Verificado con axe | Chrome completó alta y edición en móvil/escritorio, ambos temas; axe sin incidencias. |
| 15 | Previsualización administrativa antes de publicar | Verificado | Chrome comprobó la previsualización y enlace externo con atributos seguros. |
| 16 | Confirmación de publicación, retirada y archivado | Verificado | Chrome confirmó cada diálogo y esperó la respuesta HTTP correspondiente. |
| 17 | Responsive y tema institucional | Verificado | Chrome: 375 y 1440 px, claro y oscuro, sin desbordamiento; cuatro auditorías axe sin incidencias. |
| 18 | Persistencia tras reiniciar | Verificado | El runner reinició Next y la prueba posterior consultó oferta archivada y auditoría en PostgreSQL. |
| 19 | Migración conserva datos anteriores | Verificado | Aplicación aislada de la migración 10 después de las nueve existentes; resultados `SiteSettings`, `User` y `AuditLog` idénticos antes/después. |
| 20 | Recorrido completo Chrome crear→archivar | Verificado | `scripts/test-employment-browser.mjs` completó todo el flujo en Chrome. |
| 21 | axe en interfaz nueva | Verificado | Cuatro combinaciones (375/1440 × claro/oscuro), cero incidencias. No supone auditoría manual integral WCAG. |
| 22 | Regresión de las fases anteriores | Verificado en suites automatizadas | `npm run test:integration` completo: suites de base/identidad, institución, multimedia, evaluaciones, progreso, intentos, formación, empleo y reinicios. |
| 23 | Catálogo público de ofertas | Fuera de alcance | Fase 9.2 pendiente. |
| 24 | Candidaturas internas, CV, selección y correo | Fuera de alcance | No implementar en este MVP. |

La evidencia solo se actualizará a **Verificado** después de observar el resultado correspondiente. No se declara conformidad WCAG integral con axe únicamente.

## Resultado de ejecución de esta rama

- `npm test`: 84 unitarias aprobadas.
- `npm run test:integration`: 66 escenarios de integración antes del reinicio (5 pruebas de navegador no relacionadas con empleo omitidas en el modo no visual) y 6 pruebas de persistencia tras reinicio aprobadas. La suite específica F con `HECHOS_VISUAL_TEST=1` aprobó sus 4 pruebas, incluida Chrome.
- Migración independiente: preservó las filas sembradas de configuración, usuario y auditoría exactamente.
- `npm run db:validate`, `npm run typecheck`, `npm run lint` y build Webpack: completados correctamente.
- Axe de la interfaz de empleo: 4 auditorías sin incidencias.
- Capturas de Chrome se guardaron bajo un directorio temporal fuera del repositorio; `docs/screenshots/` no se usa para esta prueba.

## Revalidación integrada · Fase 9.3

En una base aislada y mediante Chrome se repitió el ciclo de administración junto con una cuenta participante: la oferta publicada apareció en el catálogo y su detalle; después de retirarla dejó de aparecer y el detalle dejó de ofrecer postulación; al archivarla siguió fuera del catálogo. También se verificaron de nuevo autenticación/rol, rechazo de URLs no HTTPS y entradas inválidas, validación de fecha, auditoría y persistencia de estados tras reinicio. Se conserva la evidencia anterior de 9.1; el recorrido integrado de la Fase 9.3 se registra en [cierre de la Fase 9](FASE_9_CIERRE.md).
