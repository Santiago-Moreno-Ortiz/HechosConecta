# Fase 9 · cierre del portal de empleo MVP

## Alcance comprobado

Las fases 9.1–9.3 cubren gestión administrativa de ofertas y un catálogo autenticado para participantes. El participante puede buscar y filtrar ofertas, consultar detalles públicos y abrir un enlace HTTPS externo. El MVP no registra candidaturas ni guarda CV.

| Criterio de salida | Estado | Evidencia |
| --- | --- | --- |
| Administrador crea borrador, previsualiza, publica, edita, retira y archiva | Verificado | Chrome con cuenta ADMIN ficticia y PostgreSQL aislado. Se observó respuesta HTTP en las transiciones y estado accesible en interfaz. |
| Participante ve una oferta publicada y abre detalle/postulación externa | Verificado | Chrome con una cuenta USER aislada; enlace configurado como `https://jobs.example.test/chrome`. El destino se simuló/interceptó. |
| Oferta retirada y archivada desaparece; detalle deja de ofrecer postulación | Verificado | Recorrido Chrome con el mismo participante recargando el catálogo tras cada transición; después del archivo no se renderizan detalles ni enlace. |
| Autenticación, rol y contraseña inicial | Verificado | Integración comprueba acceso anónimo, participante contra API ADMIN y cuenta ADMIN con contraseña temporal; el flujo Chrome usa cuentas activas y roles separados. |
| Validación HTTPS, fecha, enums e ID | Verificado | Unitarias y HTTP rechazan esquema inseguro, credenciales, HTML/controles, fecha inexistente, enums y entradas inválidas. |
| Filtros públicos de vigencia y búsqueda | Verificado | HTTP comprueba borrador, archivada, fecha vencida, fecha vigente y sin fecha; búsqueda por puesto, empresa y ubicación, modalidad, jornada, orden y páginas. |
| Respuesta no expone metadatos administrativos ni oferta no disponible | Verificado con limitación HTTP documentada | El detalle selecciona campos públicos. Pruebas inspeccionan el cuerpo HTML para IDs de borrador/archivo/vencido/desconocido; no aparece empresa/detalle/enlace de oferta ni `responsibleAdminId`. Next puede haber enviado status 200 al empezar streaming antes de conocer el resultado. |
| Auditoría e integridad | Verificado | El recorrido HTTP verifica siete eventos administrativos; carreras simultáneas publican una sola vez. El archivado conserva la fila y rechaza edición/publicación posterior. |
| Persistencia y datos previos | Verificado | Las diez migraciones aplican desde cero en PostgreSQL aislado; la prueba del runner compara filas previas de settings, usuario y auditoría. Prueba tras reinicio recupera oferta y auditoría. No se añadió migración en 9.2/9.3. |
| Temas, responsive y axe | Verificado automáticamente | Chrome catálogo/detalle y administración a 375/1440 px, claro/oscuro: 12 auditorías axe sin incidencias y sin overflow horizontal. |
| Teclado, foco, formularios y mensajes | Verificado en los pasos cubiertos | Chrome prueba Tab hacia enlace de salto, tabulación hasta Confirmar y activación con Enter; formularios por etiquetas accesibles y mensajes de estado observables. No sustituye una auditoría manual de todas las ayudas técnicas. |
| Regresión de identidad, usuarios, multimedia, formación, evaluaciones e historial | Verificado en suites automatizadas | Suite completa de integración ejecutada sobre base aislada; no hubo fallos. |
| Proveedores de empleo reales | Pendiente | No se usaron destinos reales. El enlace externo fue interceptado en Chrome y no se enviaron datos personales. |
| Candidaturas internas, CV, seguimiento y automatizaciones | Fuera del MVP | No implementados. |

## Resultados técnicos de esta revisión

- `npm test`: 85 pruebas unitarias aprobadas.
- `npm run test:integration`: 67 escenarios aprobados; seis escenarios Chrome de otros grupos omitidos en la ejecución no visual; seis comprobaciones de persistencia después de reinicios aprobadas.
- Grupo F visual aislado: 6/6 pruebas aprobadas; contiene el recorrido administrativo y el recorrido participante integrados.
- Axe: cuatro combinaciones administrativas y ocho combinaciones de catálogo/detalle (375 y 1440 px, claro y oscuro), cero incidencias.
- `prisma validate`, `npm run typecheck`, `npm run lint`, `npm run build -- --webpack` y `git diff --check`: correctos.
- PostgreSQL aislado aplicó las diez migraciones existentes. No se modificaron filas ni configuraciones de la instalación habitual; no se agregó migración.

## Límite de streaming Next.js

El acceso de detalle consulta por UUID, estado `PUBLISHED` y fecha de vencimiento antes de devolver campos públicos. La prueba HTTP encontró que Next.js puede comenzar la respuesta streaming antes de que termine la consulta y, por ello, dejar código 200 aunque el resultado final sea `notFound`. En los casos probados el HTML no incluye información de la oferta ni botón/enlace de postulación. Se conserva como limitación del status HTTP; la consulta bloquea el contenido protegido en PostgreSQL. Resolver el status previo al primer byte requeriría cambiar la estrategia de renderizado/datos y queda pendiente si la operación exige que el código HTTP también sea 404.

## Alcance de accesibilidad

Las 12 ejecuciones axe fueron limpias y el recorrido manual automatizado comprobó foco y activación por teclado de la confirmación. Esto no acredita conformidad WCAG global ni reemplaza evaluación manual con lectores de pantalla, alto contraste y otras tecnologías de asistencia.
