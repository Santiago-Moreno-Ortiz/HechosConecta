# Fase 12.2 · aceptación técnica

Estado: implementación de preparación y revisión; aprobación jurídica institucional y publicación bloqueadas. No se declara cumplimiento legal definitivo.

| Criterio | Evidencia |
|---|---|
| Navegación y centro administrativo | `/admin/cumplimiento-legal`, layout institucional y ruta API con autenticación ADMIN. |
| Persistencia y versiones | Migración aditiva `202612240001_legal_documents`, modelos `LegalDocument`, `LegalVersion`, `LegalDecision`; no aplicada a la base habitual. |
| Revisión y auditoría | Nuevas versiones, revisión/devolución/archivo; eventos `legal.*` sin cuerpo en `AuditLog`. |
| Aprobación y publicación | Bloqueadas en servidor; no se inventa autoridad ni aprobación. Las rutas públicas no existen. |
| Fuentes | Web institucional consultada 24-12-2026: aviso legal, privacidad y cookies; EUR-Lex presentó verificación de robot en consulta directa, referencia RGPD conservada de Fase 12.1; BOE y AEPD consultados. |
| Pendientes | Confirmación de identidad y representante, bases, conservación, DPD, EIPD, licencias, proveedores, accesibilidad manual y mandato de aprobación. |

## Ejecución

Con Node 24.24.0 (`PATH=/tmp/hechos-node24/node_modules/.bin:$PATH`, `node /usr/bin/npm`):

| Comprobación | Resultado |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm run db:validate` | Aprobados. |
| `npm test` | 15 archivos, 102 pruebas unitarias aprobadas. |
| `npm run build -- --webpack` | Aprobado con TypeScript; `/tmp/hechos-122-final2-build.log`. |
| `HECHOS_TEST_DATABASE_URL=<URL aislada> HECHOS_VISUAL_TEST=1 npm run test:integration` | 90 pruebas aprobadas, ninguna omitida; 10 recorridos de navegador. Registro `/tmp/hechos-122-last-integration.log`. Posteriormente se ampliaron textos y se añadió la vista de auditoría con referencias de documento y versión; el grupo K se repitió sobre ese estado final. |
| Grupo K específico con Chrome | 3 pruebas aprobadas en el estado final; cuatro auditorías axe (375/1440 px, claro/oscuro), actividad reciente y vista previa sin ejecución de HTML. Registro `/tmp/hechos-122-final2-legal.log`. |
| `git diff --check` | Aprobado para cambios rastreados; no incluye archivos no rastreados. |

La primera ejecución visual del centro detectó contraste insuficiente durante la transición de tema; se corrigió en los botones del centro y la repetición pasó. Al añadir la vista de auditoría, una prueba falló porque su selector coincidía con dos eventos válidos; se acotó al actor de prueba y la repetición pasó. Se han comprobado permisos, ausencia de rutas públicas, vistas vacías, decisiones persistentes, creación, edición, concurrencia entre dos administradores, cambios de estado, revisión, devolución, archivo, bloqueo de aprobación/publicación, contenido inmutable, XSS y auditoría. Para verificar inmutabilidad se insertó **solo en una base ficticia aislada** un registro de estado publicado; no representa aprobación real ni contenido disponible públicamente. La suite repitió el seed y reinició Next, y verificó historial y auditoría legales conservados. La migración incremental se aplicó en otra base nueva con filas ficticias anteriores en `SiteSettings`, `User` y `AuditLog`, y se compararon antes y después.

PostgreSQL `127.0.0.1:55432`, Mailpit `127.0.0.2` y directorios temporales se verificaron aislados; no se migró ni modificó la base habitual, y se conservaron las bases de prueba. Chrome comprobó también el flujo de crear, enviar a revisión y devolver a borrador; capturas en `/tmp/hechos-122-final2-shots`. Las auditorías automatizadas no sustituyen la revisión manual de accesibilidad. La prueba de concurrencia emitió una advertencia deprecada de `pg` sobre consultas simultáneas; no falló y debe revisarse antes de futuras actualizaciones del driver.

**Aceptación técnica:** satisfechos los controles implementables de esta fase, con aprobación y publicación expresamente bloqueadas. Aprobación jurídica y decisiones institucionales siguen pendientes; sin despliegue ni inicio de la Fase 12.3.
