# Fase 10.1 · Matriz de aceptación

Estados: **Verificado** significa que la comprobación se ejecutó; **Pendiente** indica evidencia aún necesaria; **Fuera de alcance** no forma parte de esta subfase.

| # | Criterio | Estado | Evidencia |
|---:| --- | --- | --- |
| 1 | Total, activas, desactivadas y altas recientes de usuarios | Verificado | Integración HTTP/PostgreSQL: comparación de conteos antes y después de crear y desactivar un participante ficticio. |
| 2 | Total de cursos y conteos por estado | Verificado | Filas publicadas, en borrador y archivadas; resultado cotejado con agregación del servicio. |
| 3 | Participantes con progreso y lecciones completadas | Verificado | Dos referencias de progreso para una cuenta participante producen un participante distinto y una finalización. |
| 4 | Recursos totales, disponibles, archivados y almacenamiento | Verificado | Recursos locales READY/ARCHIVED y externo READY; suma local de bytes originales y vistas previas cotejada. |
| 5 | Ofertas por estado y vigencia temporal | Verificado | Publicadas vencida y vigente, borrador y archivada; vencer no cambia el estado publicado. |
| 6 | Resumen sin datos privados ni valores simulados | Verificado | La respuesta del servicio solo contiene fecha y agregados; prueba rechaza emails e IDs de fixtures. Chrome compara cifras mostradas con PostgreSQL. |
| 7 | Sesión, cuenta activa, contraseña inicial y rol ADMIN | Verificado | HTTP sin sesión redirige; participante redirige a `/inicio`; consulta del servicio rechaza rol no administrativo. La puerta de página usa `pageUser("admin")`. |
| 8 | Estado de datos vacíos, carga y error | Pendiente | Grupo G verificó mensajes de ausencia en cursos, recursos y ofertas. `loading.tsx` y `error.tsx` se compilaron, pero no se provocó una caída de base ni una transición de carga para recorrer esos estados en navegador. |
| 9 | Responsive, claro/oscuro, paleta e isotipo compartido | Verificado | Chrome a 375 y 1440 px, temas claro y oscuro, token `#69b2e6`, sin desbordamiento horizontal. Capturas temporales en `/tmp/hechos-dashboard-shots-*`. |
| 10 | Accesibilidad automatizada y foco | Verificado parcialmente | Cuatro auditorías axe (375/1440 × claro/oscuro), sin incidencias; foco inicial llega al enlace de salto. No equivale a revisión WCAG integral. |
| 11 | Persistencia tras reiniciar | Verificado | Runner completo reinició Next.js en PostgreSQL aislado; la prueba de dashboard recuperó las filas de cursos, progreso, multimedia y empleo. |
| 12 | Diez migraciones anteriores y regresión | Verificado | Runner aplicó las diez migraciones a una base aislada y ejecutó suites previas de identidad, personalización, multimedia, formación, evaluaciones e empleo. No se añadió migración. |
| 13 | Prisma, TypeScript, ESLint, Webpack y diff check | Verificado | `prisma validate`, generación/tipado, ESLint, build Webpack y `git diff --check` finalizaron correctamente. |
| 14 | Exportaciones e informes analíticos avanzados | Fuera de alcance | No implementados en 10.1. |

## Resultados de la ejecución

- 90 pruebas unitarias aprobadas.
- 68 escenarios de integración aprobados en la ejecución completa; los casos de navegador de otras fases permanecieron omitidos en esa ejecución general.
- 2 pruebas del grupo aislado de dashboard aprobadas, incluida una sesión real de Chrome.
- 7 verificaciones de persistencia tras reiniciar aprobadas, incluida la nueva prueba del panel.
- 4 auditorías axe del panel en Chrome, sin incidencias.
- Las capturas de claro/oscuro y móvil/escritorio se conservaron en un directorio temporal bajo `/tmp`, fuera del repositorio.
- Esquema Prisma válido; las diez migraciones existentes se aplicaron a la base aislada. No se cambió ni se migró la base habitual.
- TypeScript, ESLint y build de producción Webpack correctos.

Pendientes: probar el boundary de error forzando un fallo de PostgreSQL y revisión manual con tecnologías de asistencia. Las comprobaciones axe y la navegación inicial por teclado no constituyen conformidad global WCAG.
