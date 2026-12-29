# Autorización institucional

## Estado histórico de la Fase 12.3.1-A

**Estado: no implementada operativamente.** No existe ningún procedimiento activo para designar, revocar, aprobar ni publicar. El rol ADMIN no acredita representación institucional. Una referencia documental o una marca en la base de datos no prueba por sí misma que una autorización sea auténtica. La asociación debe confirmar las personas, las facultades y el procedimiento de verificación antes de conceder facultades reales.

Se han definido las capacidades separadas `PREPARE`, `REQUEST_REVIEW`, `REVIEW`, `APPROVE`, `AUTHORIZE_PUBLICATION` y `PUBLISH`, y una regla preliminar comprobable en `src/modules/legal/authorization-policy.ts`. Esta función **no está conectada** a las operaciones ni al portal: no es RBAC operativo, no verifica la autenticidad de las pruebas y no concede ningún permiso. Las operaciones de borrador existentes mantienen sus controles anteriores de administrador; aún no se han dividido con estas facultades.

### Trabajo identificado en la fase anterior

- Diseñar y revisar una incorporación inicial fuera del canal de administración ordinario: identidad del verificador, controles independientes, documentación verificable y prevención de autodesignación y concesión recíproca. Deshabilitarla por defecto y limitar el acceso a la infraestructura de datos. No confundir una afirmación del operador con la verificación institucional.
- Persistir designaciones, alcance, identidad, entidad, fechas, referencia de la evidencia y revocaciones con restricciones e historial inmutables. Decidir quién puede designar y revocar, y auditar cada operación sin copiar datos innecesarios.
- Comprobar la facultad y su vigencia en el servidor, en la misma transacción que cada operación, con protección frente a revocaciones concurrentes. Asociar revisión, aprobación, autorización de publicación y publicación a una versión concreta; conservar la inmutabilidad del contenido y del historial.
- Definir cómo afectan el vencimiento y la revocación a actos pasados y documentos ya publicados, así como la retirada y la versión vigente. La separación de aprobador y publicador sigue pendiente de decisión institucional; no debe asumirse que la misma persona puede ejercer ambas funciones.
- Sustituir la consulta cerrada del participante solo cuando pueda comprobar toda la cadena de autoridad y publicación, con pruebas negativas y concurrentes. Mantener errores genéricos y representación como texto.
- Crear y revisar migraciones aditivas. Para una instalación con datos: revisar SQL, verificar copia y restauración, identificar el destino PostgreSQL, comprobar compatibilidad y obtener autorización expresa antes de aplicar. La migración `202612240001_legal_documents` continúa pendiente en la instalación habitual según la última comprobación documentada; no se ha vuelto a consultar en este trabajo.

Las rutas públicas siguen sin servir documentos. La Fase 12.3.1-A no cumple sus criterios de aceptación; no hay aprobación institucional ni publicación jurídica.

### Evidencia de la ejecución anterior

Con Node 24.24.0 (`PATH=/tmp/hechos-node24/node_modules/.bin:$PATH`, `node /usr/bin/npm`): `npm run typecheck`, `npm run lint` y `npm run db:validate` terminaron correctamente. `npm test` ejecutó 106 pruebas unitarias correctamente, incluidas dos de la regla preliminar. `npm run build -- --webpack` falló en el entorno restringido al interpretar `tsc --showConfig` (traza completa en `/tmp/hechos-1231a-build.log`); repetido fuera de esa restricción terminó correctamente (`/tmp/hechos-1231a-build-unsandboxed.log`). `git diff --check` terminó correctamente para los archivos rastreados; no comprueba los no rastreados.

`HECHOS_TEST_DATABASE_URL=<control aislado en 127.0.0.1:55432> HECHOS_VISUAL_TEST=1 npm run test:integration` terminó correctamente: 92 pruebas, incluidos navegador, axe y persistencia tras reinicio. El runner creó bases ficticias nuevas, conservadas, y usó Mailpit exclusivo en `127.0.0.2`; no se aplicaron migraciones a la base habitual. Registro completo: `/tmp/hechos-1231a-integration.log`. Se observó el aviso de deprecación de `pg` previamente registrado para la prueba de concurrencia legal. Estas pruebas verifican el flujo anterior bloqueado y el portal existente, no un flujo institucional autorizado inexistente.

## Fase 12.3.1-B · implementación

La implementación posterior sustituye el estado preliminar anterior: `LegalMandate` conserva la cuenta designada, la cuenta verificadora distinta, entidad, referencia externa, fechas y revocación; `LegalMandatePermission` enumera facultades, y `LegalWorkflowEvent` conserva decisiones por versión. Las facultades se sellan antes de ser utilizables; PostgreSQL impide añadirlas después, modificar o borrar decisiones, y alterar un mandato salvo para sellarlo o revocarlo. Las claves foráneas restringen la eliminación de cuentas y versiones relacionadas. `AuditLog` registra designación, revocación y operaciones sin contenido documental.

El acceso administrativo sigue exigiendo sesión, cuenta activa, contraseña personal y rol ADMIN. Además, el servidor exige facultades concretas para preparar, pedir revisión, revisar/devolver, aprobar, autorizar, publicar o retirar. `MANAGE_AUTHORIZATIONS` permite a una persona designada registrar o revocar mandatos ajenos; el servidor rechaza la autodesignación. La comprobación de facultades bloquea la fila del mandato durante la transacción, de modo que la revocación y el acto concurrentes se serializan. La expiración, la revocación y una cuenta desactivada impiden actos nuevos. Una revocación posterior no elimina ni invalida automáticamente los actos efectuados válidamente antes de ella.

### Incorporación inicial supervisada

No se concede ninguna facultad al crear administradores. La aplicación no ofrece un endpoint de bootstrap. El proceso separado `scripts/legal-bootstrap.ts` exige `HECHOS_LEGAL_BOOTSTRAP=enabled` y el argumento `--confirmar-verificacion-externa`, utiliza `DATABASE_URL` del operador, y solo admite la primera designación cuando no existe ninguna. Lee por entrada estándar un objeto con `verifierEmail`, `verifierPassword` y `mandate` conforme a `mandateInput`: `subjectId`, `evidenceReference`, `designatedAt`, `verifiedAt`, `validUntil`, `permissions` y el literal `externalVerification`. El proceso verifica la credencial únicamente para identificar la cuenta verificadora; no la considera una prueba de representación. No se crea una sesión ni se guarda la contraseña en texto plano. Usar entrada privada, sin guardar el JSON en archivos, argumentos ni historial. Las cuentas verificadora y designada deben ser administradores activos distintos. La primera designación debe incluir `MANAGE_AUTHORIZATIONS` para habilitar la gestión posterior.

**Límite de confianza:** el literal y la referencia registran una declaración del operador, no verifican por sí mismos un documento ni la identidad física. Antes de usarlo con datos reales, la asociación debe verificar externamente la identidad de ambas personas, el alcance y la vigencia del documento, registrar su referencia y supervisar la ejecución por personal distinto del designado. El acceso al proceso, sus variables y credenciales de base de datos debe limitarse a operadores autorizados; quien controle PostgreSQL como propietario puede eludir controles de aplicación. No usar contraseñas de administrador como prueba de representación. Sin la comprobación externa no debe activarse el proceso. No se ha ejecutado contra la instalación habitual.

Un gestor autorizado puede registrar nuevos mandatos desde el centro legal; esa operación exige la confirmación de verificación externa por la asociación y conserva al actor de la sesión como verificador. También puede revocar. La interfaz muestra nombres, facultades, fechas y referencia; no almacena el documento de evidencia. Definir y revisar institucionalmente los procedimientos para verificar identidad, impedir concesiones recíprocas indebidas, conservar la evidencia y rotar o revocar gestores. La separación de las personas que aprueban y publican sigue pendiente de decisión institucional: el sistema exige facultades separadas pero permite que una persona tenga ambas.

### Migración y operación

`202612240002_institutional_authority` es incremental y requiere antes `202612240001_legal_documents`. Ambas permanecen pendientes en la instalación habitual según el estado previamente documentado; no se ha consultado ni modificado esa base durante esta fase. Antes de aplicarlas: revisar ambas migraciones SQL y privilegios del rol de aplicación; verificar copia y restauración; identificar y comprobar el destino PostgreSQL; comprobar historial y compatibilidad de migraciones; obtener autorización expresa y solo entonces ejecutar el procedimiento de despliegue revisado. No se han activado mandatos reales.

El estado `PUBLISHED` aislado no basta. El participante solo recibe versiones con los cuatro actos de revisión, aprobación, autorización de publicación y publicación vinculados a mandatos válidos en el momento del acto, sin retirada. El contenido se representa como texto escapado. Una nueva edición crea otra versión y no hereda esos actos. Una publicación anterior debe retirarse expresamente antes de publicar su sustituta. Las rutas públicas `/legal/...` permanecen sin implementar.

### Evidencias técnicas de 12.3.1-B

Con Node 24.24.0 y `PATH=/tmp/hechos-node24/node_modules/.bin:$PATH`, usando `node /usr/bin/npm`:

| Comprobación | Resultado |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run db:validate` | Correctos. |
| `npm test` | 106 pruebas unitarias aprobadas. |
| `npm run build -- --webpack` | Correcto fuera de las restricciones de procesos; `/tmp/hechos-1231b-build-final4.log`. |
| `HECHOS_TEST_DATABASE_URL=<control aislado> HECHOS_VISUAL_TEST=1 npm run test:integration` | 94 pruebas aprobadas; `/tmp/hechos-1231b-regression-final.log`. Incluye persistencia de la cadena y lectura tras reiniciar. |
| `HECHOS_VISUAL_GROUP=M HECHOS_VISUAL_TEST=1 npm run test:integration` con el control aislado | Flujo final aprobado; `/tmp/hechos-1231b-acceptance.log`. Se verificaron ocho combinaciones de axe en portal y administración, ambos temas y 375/1440 px; capturas en `/tmp/hechos-1231b-acceptance-shots`. La comprobación automatizada no sustituye revisión manual de accesibilidad. |
| `HECHOS_TEST_DATABASE_URL=<control aislado> node scripts/test-legal-migration.mjs` | Migraciones anteriores y nueva aplicadas en orden a una base nueva; el borrador ficticio se conservó y no se creó ninguna designación. |
| `git diff --check` | Correcto para cambios rastreados; no cubre archivos no rastreados. |

La prueba de fallo de consulta renombra temporalmente una tabla **solo en la base ficticia**, comprueba el mensaje genérico en Chrome y restaura el nombre con `finally`; la traza de Prisma esperada aparece en el log. Next.js puede haber comenzado a transmitir con HTTP 200 antes de mostrar el límite de error. Una ejecución anterior asumió erróneamente un estado 500 y falló (`/tmp/hechos-1231b-group-m-final.log`); otra sufrió el cierre de una conexión HTTP reutilizada tras Chrome (`/tmp/hechos-1231b-m-final2.log`). Ambas se corrigieron y se repitieron. La prueba de concurrencia sigue emitiendo la advertencia conocida de deprecación de `pg`.

Las pruebas usaron exclusivamente PostgreSQL `127.0.0.1:55432` y Mailpit `127.0.0.2`, con bases nuevas conservadas. No se aplicaron migraciones ni mandatos a la base habitual. La prueba de regresión completa se ejecutó antes del último ajuste de presentación que añade el nombre del revocador; el grupo M visual se repitió con ese ajuste. El portal devuelve el estado informativo si todavía no existe la tabla de la nueva migración; no se ha ensayado esa situación en la base habitual.

Si se revocan o caducan todos los mandatos de gestión, no existe recuperación automática: la incorporación inicial solo admite una base sin mandatos. Antes de la operación real, la entidad debe definir y revisar un procedimiento de recuperación supervisada que preserve el historial; no se ha habilitado ningún bypass.
