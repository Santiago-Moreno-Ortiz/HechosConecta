# Aceptación de la Fase 12.3.2

No hay finalidades opcionales reales aprobadas ni habilitadas. El tema de cuenta es una preferencia funcional; el motor de consentimientos se ensaya con una finalidad ficticia únicamente en una base de integración verificada. La aceptación técnica no es aprobación jurídica ni autorización para activar proveedores externos.

| Criterio | Evidencia / límite |
| --- | --- |
| Finalidades | [Inventario y bases candidatas](PROCESSING_PURPOSES.md); bases y proveedores pendientes de decisión. |
| Preferencia real | Tema existente en `User.theme`, compartido con el selector de cabecera; auditoría de cambios nuevos. |
| Evidencias | `ConsentPurpose`, `ConsentNotice` y `ConsentEvent`; catálogo inicial vacío, eventos y textos protegidos contra modificación y borrado; consulta exclusiva de la propia sesión. |
| Retirada | Una nueva evidencia conserva la anterior. La última decisión y versión determinan si la compuerta ficticia permite la operación; solicitudes obsoletas reciben conflicto. No existe aún tratamiento opcional real conectado. |
| Instalación habitual | Migraciones legales anteriores y nueva pendientes según estado conocido; no se aplicó ninguna en esta fase. Sin designaciones ni consentimientos reales creados. |
| YouTube y Vimeo | Integraciones existentes sujetas a evaluación; el clic de reproducción no acredita por sí solo consentimiento de seguimiento. Esta fase no construye un banner ni un gestor general de cookies. |
| Validación | Node 24.24.0: TypeScript, ESLint y Prisma correctos; 110 unitarias y 96 de integración aprobadas; build de producción correcto. Grupo visual de consentimiento y recorrido completo con Chrome y axe. |

El catálogo real está cerrado en el código: para habilitar una futura finalidad habrá que acreditar aprobación institucional, integrar su control con el tratamiento efectivo, resolver las carreras con operaciones en curso y repetir las pruebas. La finalidad ficticia depende de un entorno de pruebas con comprobaciones de servidor y base aislados, y no debe activarse en instalaciones reales.

## Evidencias ejecutadas

Con `PATH=/tmp/hechos-node24/node_modules/.bin:$PATH` y `node /usr/bin/npm`:

| Comando | Resultado |
| --- | --- |
| `npm run typecheck`; `npm run lint`; `npm run db:validate` | Correctos. |
| `npm test` | 18 archivos, 110 pruebas aprobadas. |
| `npm run build -- --webpack` | Correcto con Node 24 fuera de la restricción de procesos; `/tmp/hechos-1232-build-complete.log`. |
| `HECHOS_TEST_DATABASE_URL=<control aislado> HECHOS_CONSENT_TEST=1 HECHOS_VISUAL_TEST=1 npm run test:integration` | 96 pruebas aprobadas, incluidas autenticación, formación, centro legal y persistencia de consentimiento tras reinicio; `/tmp/hechos-1232-regression-final.log`. |
| Mismo comando con `HECHOS_VISUAL_GROUP=N` | Flujo ficticio, estados de error y cuatro combinaciones de axe, 375/1440 px y claro/oscuro, correctos; `/tmp/hechos-1232-acceptance.log`; capturas `/tmp/hechos-1232-acceptance-shots`. No sustituye una revisión manual de accesibilidad. |
| `git diff --check` | Correcto para cambios rastreados; no cubre archivos no rastreados. |

Las migraciones se probaron en orden sobre bases nuevas de `127.0.0.1:55432`, con Mailpit exclusivo `127.0.0.2`; las bases ficticias se conservaron. La comprobación incremental preservó el borrador jurídico ficticio y verificó el catálogo de finalidades vacío. No se consultó ni modificó la base habitual.

Se registraron intentos anteriores fallidos: la prueba directa usó inicialmente el prefijo de cookies de un entorno distinto al del servidor (`/tmp/hechos-1232-consent.log`); una aserción de navegador esperaba que el radio cambiara antes de terminar el guardado asíncrono (`/tmp/hechos-1232-consent2.log`); y una regresión arrancada antes de terminar el ajuste de trazabilidad ejecutó pruebas nuevas contra el artefacto anterior (`/tmp/hechos-1232-regression.log`). Se corrigieron y repitieron con los resultados indicados. La prueba previa de error del centro legal provoca deliberadamente una excepción de tabla ausente en una base ficticia y la restaura; su traza esperada permanece en el registro de regresión.

**Estado:** criterios técnicos cubiertos para la preferencia real y el motor ficticio aislado. No hay tratamiento opcional real conectado ni aprobado: su activación, la revisión jurídica, las migraciones en la instalación habitual y la evaluación de reproductores y cookies permanecen pendientes.
