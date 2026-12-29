# Fase 12.1 · aceptación preliminar

Estado: preparación de auditoría; no aprobación institucional ni cumplimiento legal definitivo. La matriz de fase 11.1 documenta validación histórica y pendientes; no se reproducen sus resultados como nuevas pruebas. La indicación de iniciar 12.1 procede del encargo explícito.

| Entregable | Estado |
|---|---|
| Fuentes oficiales e identidad | Consultadas; cotejo registral y decisiones pendientes. |
| Inventario y matriz | Borradores basados en inspección estática, no RAT aprobado. |
| Cookies y terceros | Inspección estática; falta observación de navegador y contratos. |
| Riesgos y EIPD/DPD | Evaluación preliminar; conclusiones condicionadas a hechos pendientes. |
| Arquitectura y derechos | Diseñados; sin ruta ni procesos operativos, sin políticas publicadas. |
| Pruebas de esta fase | Ver sección de resultados al final; no extrapolar resultados históricos. |
| Fase 12.2 | No iniciada; requiere indicación de continuar tras revisión de esta fase. |

## Resultados ejecutados

- `npm run typecheck`: aprobado, Prisma Client y tipos generados; `tsc --noEmit` sin errores.
- `npm run lint`: aprobado.
- `npm test`: 13 archivos y 95 pruebas aprobadas.
- `npm run db:validate`: esquema Prisma válido.
- `npm run build -- --webpack`: falló dos veces al procesar la salida de TypeScript `--showConfig`; la causa no se ha establecido. La llamada directa a `tsc --showConfig` muestra JSON. Entorno disponible Node 22.23.1 frente a Node 24 requerido por el proyecto; no se atribuye el fallo a esa diferencia sin evidencia.
- Integración: no ejecutada; depende de build funcional y `scripts/test-employment-migration.mjs` elimina una base de prueba. La instrucción del proyecto exige autorización previa para eliminar datos; no se usó la base habitual.
- `git diff --check`: aprobado para cambios rastreados; también revisar los archivos nuevos antes de integrar.

No se ejecutaron navegador, observación de cookies, escaneo de dependencias ni verificaciones de infraestructura. Sin migraciones ni modificación de cuentas o datos reales.

## Subfase 12.1.1 · validación técnica del 24-12-2026

El build previo falló en el sandbox al capturar la salida de `tsc --showConfig` desde `getTypeScriptConfigurationCli` de Next 16.5.1: el proceso notificó salida correcta pero la captura llegó vacía. La invocación directa del mismo CLI imprimió JSON. Al ejecutar exactamente la captura de Next fuera de esa restricción se recibieron 10.502 caracteres de JSON válido con Node 22; por tanto Node 22 no explica por sí solo el fallo. El proyecto exige Node 24.24.0 (`.nvmrc`, `package.json`); se instaló sin conexión en `/tmp/hechos-node24`, sin cambiar Node global. npm 10.9.8, Next 16.5.1, TypeScript 5.9.3.

Diagnóstico completo conservado en `/tmp/hechos-1211-typescript-error.log`; reproducción del error y causa:

```text
Error: Could not parse output from TypeScript's --showConfig.
    at Object.getTypeScriptConfigurationCli (/home/tsh/Developer/hechos-conecta/node_modules/next/dist/lib/typescript/runTypeScriptCli.js:238:15)
    at process.processTicksAndRejections (node:internal/process/task_queues:103:5) {
  [cause]: SyntaxError: Unexpected end of JSON input
      at JSON.parse (<anonymous>)
      at Object.getTypeScriptConfigurationCli (/home/tsh/Developer/hechos-conecta/node_modules/next/dist/lib/typescript/runTypeScriptCli.js:236:21)
      at process.processTicksAndRejections (node:internal/process/task_queues:103:5)
}
```

No se cambió Next ni se omitió la validación: la corrección de ejecución es usar Node 24 y un entorno que permita la captura de procesos. Los comandos siguientes se ejecutaron con `PATH="/tmp/hechos-node24/node_modules/.bin:$PATH"` y con `node /usr/bin/npm` para asegurar que npm y sus hijos usan Node 24:

| Comando | Resultado |
|---|---|
| `node /usr/bin/npm run typecheck` | Aprobado. |
| `node /usr/bin/npm run lint` | Aprobado. |
| `node /usr/bin/npm run db:validate` | Esquema válido, sin conexión necesaria a datos. |
| `node /usr/bin/npm test` | 13 archivos, 95 pruebas aprobadas. |
| `node /usr/bin/npm run build -- --webpack` | Aprobado, incluida comprobación TypeScript; log completo `/tmp/hechos-build-node24.log`. |
| `HECHOS_TEST_DATABASE_URL=<URL aislada> HECHOS_VISUAL_GROUP=J node /usr/bin/npm run test:integration` | 1 integración de cabeceras aprobada y migración incremental validada; 10 migraciones y seed aplicados a base aislada. No es la suite completa. |
| URL de prueba con puerto 5433 y `node node_modules/tsx/dist/cli.mjs scripts/test-identity.ts` | Rechazada antes de abrir conexión; salida no cero. |
| `git diff --check` | Verificado al finalizar la subfase; los archivos no rastreados requieren revisión adicional. |

### Aislamiento y límites

La URL original `DATABASE_URL` se usaba para crear bases en el servidor habitual; migraba y sembraba una base aleatoria y el auxiliar de empleo ejecutaba `DROP DATABASE`. `scripts/test-assessment-migration.mjs` es un auxiliar antiguo independiente, no invocado por este lanzador, que todavía usa `DATABASE_URL` y no debe ejecutarse contra la base habitual.

El lanzador ahora exige `HECHOS_TEST_DATABASE_URL` con PostgreSQL dedicado `127.0.0.1:55432/hechos_test_control` y genera una base `hechos_test_<aleatorio>`; no reutiliza la URL habitual. La prueba incremental genera otra base y ya no ejecuta `DROP DATABASE`. Se utilizó un contenedor nuevo `hechos-phase1211-postgres`, con datos ficticios, en 55432 y volumen propio; se han conservado el contenedor, el volumen y las bases. La base habitual en 5433 no se usó. Es responsabilidad de quien ejecuta confirmar que 55432 pertenece al servidor dedicado, no a un proxy hacia otro servidor.

La suite completa sigue pendiente: incluye operaciones de borrado de datos de prueba y el flujo de identidad utiliza Mailpit de los puertos 1025/8025, compartido con el entorno habitual. No se ejecutó para respetar la prohibición de eliminar datos y evitar modificar el buzón habitual. Tampoco se realizó revisión visual, prueba de restauración ni auditoría jurídica institucional. El cierre técnico integral queda **parcial** hasta completar esas comprobaciones en condiciones autorizadas; la aprobación jurídica es independiente y sigue pendiente.

## Repetición de validación · 24-12-2026

Se repitió con Node `v24.24.0`, Next `16.5.1`, TypeScript `5.9.3` y el entorno compatible de procesos. Se usó `PATH="/tmp/hechos-node24/node_modules/.bin:$PATH"` y `node /usr/bin/npm`:

| Comando | Resultado de esta repetición |
|---|---|
| `node /usr/bin/npm run typecheck` | Aprobado. |
| `node /usr/bin/npm run lint` | Aprobado. |
| `node /usr/bin/npm run db:validate` | Aprobado. |
| `node /usr/bin/npm test` | 13 archivos y 95 pruebas aprobadas. |
| `node /usr/bin/npm run build -- --webpack` | Aprobado, incluidas las comprobaciones TypeScript de Next. Salida completa en `/tmp/hechos-1211-repeat-build.log`. |
| `HECHOS_TEST_DATABASE_URL=<servidor aislado> HECHOS_VISUAL_GROUP=H node /usr/bin/npm run test:integration` | Informes: 1 prueba aprobada; 1 prueba visual omitida. |
| `HECHOS_TEST_DATABASE_URL=<servidor aislado> HECHOS_VISUAL_GROUP=J node /usr/bin/npm run test:integration` | Cabeceras HTTP: 1 prueba aprobada. |
| `HECHOS_TEST_DATABASE_URL=<servidor aislado> HECHOS_VISUAL_GROUP=G node /usr/bin/npm run test:integration` | Panel administrativo: 1 prueba fallida; 1 prueba visual omitida. |
| `git diff --check` | Aprobado para cambios rastreados; los archivos no rastreados no quedan cubiertos. |

Cada grupo creó bases nuevas en el contenedor de PostgreSQL dedicado, aplicó 10 migraciones y pasó la comprobación incremental que conserva las filas ficticias. No se ejecutó `DROP DATABASE`; se conservan las bases, el contenedor y su volumen. La base habitual no fue utilizada. Las salidas completas se conservaron en `/tmp/hechos-1211-repeat-integration-G.log`, `/tmp/hechos-1211-repeat-integration-H.log` y `/tmp/hechos-1211-repeat-integration-J.log`.

**Regresión observada:** `tests/admin-dashboard.integration.test.ts:41` espera «Usuarios registrados» en `/admin`, pero el HTML generado devuelve una pantalla de identidad. El cambio preexistente en `src/app/admin/page.tsx` sustituye la vista con indicadores por esa pantalla. Se conservó ese cambio; no hay evidencia para decidir si se pretendía retirar los indicadores. La prueba interrumpió el recorrido en esa aserción, por lo que no se validaron sus pasos posteriores.

**Resultado por dimensión:** compilación y comprobaciones estáticas/unitarias aprobadas; validación de integración incompleta y con una regresión fallida; aprobación jurídica pendiente. La suite completa y las pruebas visuales no se ejecutaron: el recorrido integral incluye borrados de registros ficticios y el buzón Mailpit compartido, por lo que primero se requiere un procedimiento autorizado y aislamiento adicional. La Fase 12.1 **no puede considerarse técnicamente completada** mientras permanezcan el fallo del panel y la integración integral pendiente. Los documentos legales no están aprobados y la Fase 12.2 no se ha iniciado.

## Fase 12.1.2 · integración integral aislada

### Decisión sobre el panel

`docs/ADMIN_DASHBOARD.md` y la aceptación de Fase 10.1 especifican indicadores agregados para `/admin`; el commit `ab15e8e` los incorporó. El contenido actual, preexistente a esta subfase, coincide con la página de identidad del commit anterior `cdb6b4b`. Se desconoce por qué se volvió a esa versión: no hay evidencia suficiente para atribuir intención o descartar una restauración deliberada. Se conserva el cambio local y la prueba existente; decidir la interfaz requerida sigue pendiente. No se ha corregido el panel ni se han marcado sus pruebas como aprobadas.

### Aislamiento

PostgreSQL: contenedor preexistente de pruebas `hechos-phase1211-postgres`, mapeado exclusivamente a `127.0.0.1:55432`; se crean bases nuevas con nombres aleatorios. Mailpit: contenedor nuevo `hechos-phase1212-mailpit`, con puertos `127.0.0.2:1025` y `127.0.0.2:8025` y sin volúmenes; comprobados mapeos y respuesta HTTP. El runner fija ese SMTP y consulta esa API, usa credenciales y remitente ficticios y sobrescribe variables SMTP heredadas. El Mailpit habitual usa `127.0.0.1` y PostgreSQL habitual `127.0.0.1:5433`, fuera de la configuración de esta ejecución. Archivos y capturas se dirigen a directorios temporales. El marker `HECHOS_TEST_MAILPIT=1` habilita exclusivamente captura local 127.0.0.2:1025 con origen local; se agregaron pruebas unitarias de sus condiciones. No se eliminaron bases, contenedores ni volúmenes; se conservan los nuevos recursos. La prueba visual de fallo del panel renombró temporalmente una tabla en la base de prueba y la restauró en `finally`.

El runner continúa las suites tras un fallo y devuelve estado no cero al final; no convierte errores en éxitos. La base de prueba, sus cuentas y sus registros son ficticios. Las pruebas pueden borrar o modificar sus propios registros y archivos, solamente en ese entorno aislado. El auxiliar incremental conserva la base creada.

### Resultados ejecutados

Con `PATH="/tmp/hechos-node24/node_modules/.bin:$PATH"` y `node /usr/bin/npm`, Node 24.24.0:

| Comando | Resultado |
|---|---|
| `node /usr/bin/npm run typecheck` | Aprobado. |
| `node /usr/bin/npm run lint` | Aprobado. |
| `node /usr/bin/npm run db:validate` | Aprobado. |
| `node /usr/bin/npm test` | 14 archivos y 98 pruebas aprobadas, incluidas 3 de aislamiento SMTP. |
| `node /usr/bin/npm run build -- --webpack` | Aprobado con comprobación TypeScript; salida completa `/tmp/hechos-1212-build.log`. |
| `HECHOS_TEST_DATABASE_URL=<URL aislada> HECHOS_VISUAL_TEST=1 HECHOS_SCREENSHOTS_DIR=/tmp/hechos-1212-shots node /usr/bin/npm run test:integration` | 80 pruebas aprobadas y 6 fallidas; ninguna omitida en las suites que se ejecutaron. Salida 1 y log completo `/tmp/hechos-1212-integration.log`. |
| `git diff --check` | Aprobado para archivos rastreados; no abarca archivos no rastreados. |

Las 10 migraciones y el seed se aplicaron a una base nueva, y pasó la comprobación incremental de empleo. Se comprobó persistencia institucional, multimedia, evaluaciones y empleo después de reiniciar. De las seis pruebas fallidas: usuarios/temas visual y personalización visual encontraron elementos duplicados; panel funcional y visual no encontraron indicadores; error visual del panel no obtuvo la señal esperada; y persistencia del panel falló porque la prueba funcional previa no llegó a crear los datos que la alimentan. No es evidencia independiente de pérdida de datos. Los pasos posteriores a la primera aserción fallida del panel no se validaron.

**Visual:** 5 recorridos Chrome aprobados (dos de multimedia/formación, dos de empleo y uno de informes), 4 fallidos (usuarios, institución, panel y error del panel). Las pruebas con axe completadas no equivalen a revisión manual de accesibilidad.

**Cierre:** build, tipado, lint, Prisma y unitarias aprobados; integración y visual incompletas por las seis fallas. La validación técnica integral de Fase 12.1 no está cerrada. La aprobación jurídica sigue pendiente y no se ha iniciado Fase 12.2.

## Fase 12.1.3 · recuperación funcional y validación técnica

El encargo confirmó que los indicadores de Fase 10.1 deben conservarse. Se recuperó la vista agregada en `/admin` usando `pageUser("admin")` y `adminDashboardSummary`, con las métricas de usuarios, cursos y progreso, multimedia y empleo; los datos provienen de PostgreSQL. Se conservan la identidad y el layout institucionales, la navegación, el pie, los temas y los accesos de sesión, cambio de contraseña y cierre de sesión de la versión local. No se modificaron la identidad institucional ni el esquema.

Los seis fallos de 12.1.2 tenían estas causas verificadas: (1) el selector de tema se duplicaba porque `IdentityShell` estaba anidado en `Workspace`; (2) por la misma anidación se mostraban dos pies de página y se duplicaba su texto; (3–4) faltaban los indicadores del panel en la prueba funcional y visual; (5) no se ejecutaba la consulta del panel que provoca el estado de error controlado; (6) la prueba de persistencia dependía de datos que no se habían creado al detenerse la prueba funcional. Se eliminó la anidación, no se ocultaron controles ni se relajaron selectores. La prueba funcional verifica además la conservación de accesos de sesión y la existencia de un único elemento `main`.

La primera suite de esta fase también detectó fallos intermitentes de contraste durante transiciones de color en botones de personalización y navegación. Se hicieron instantáneos los cambios de color y fondo en esos controles; se mantienen las demás transiciones. Los grupos visuales C y F se repitieron con éxito, y la suite integral posterior también pasó. Se añadieron pruebas de los estados accesibles de carga y de error genérico; la comprobación de carga valida el componente renderizado, no simula una consulta lenta real. La prueba de recuperación observa una recarga completa tras restaurar la tabla aislada, no demuestra por sí sola la recuperación mediante el botón de reintento.

### Evidencia de ejecución

Con Node 24.24.0 en `/tmp/hechos-node24` y `PATH="/tmp/hechos-node24/node_modules/.bin:$PATH"`:

| Comando | Resultado |
|---|---|
| `node /usr/bin/npm run typecheck` | Aprobado. |
| `node /usr/bin/npm run lint` | Aprobado. |
| `node /usr/bin/npm run db:validate` | Aprobado. |
| `node /usr/bin/npm test` | 14 archivos, 100 pruebas aprobadas. La primera ejecución de las nuevas pruebas falló por resolución del alias `@`; se cambiaron las dos importaciones de los estados a rutas relativas y se repitió con éxito. |
| `node /usr/bin/npm run build -- --webpack` | Aprobado con TypeScript; `/tmp/hechos-1213-verified-build.log`. |
| `HECHOS_TEST_DATABASE_URL=<URL aislada> HECHOS_VISUAL_TEST=1 HECHOS_SCREENSHOTS_DIR=/tmp/hechos-1213-final-shots node /usr/bin/npm run test:integration` | 86 pruebas aprobadas, ninguna omitida; nueve recorridos Chrome aprobados. Log `/tmp/hechos-1213-final-integration.log`. Esta ejecución precedió al cambio equivalente de dos rutas de importación; después se repitieron sobre la compilación definitiva los grupos G (2 aprobadas) e I (1 aprobada). |
| `git diff --check` | Aprobado para archivos rastreados; los archivos no rastreados no quedan incluidos. |

La suite verificó acceso no autorizado, datos vacíos y disponibles, cálculo frente a registros de prueba, error sin detalles internos en la interfaz y persistencia del panel tras reiniciar. Las pruebas con Chrome y axe cubrieron claro/oscuro y diferentes tamaños; no sustituyen una evaluación manual completa con tecnologías de asistencia. Las diez migraciones se aplicaron a bases nuevas y la comprobación incremental preservó sus filas. PostgreSQL `127.0.0.1:55432` y Mailpit `127.0.0.2` estuvieron aislados; no se modificaron los servicios ni datos habituales, ni se eliminaron bases, contenedores o volúmenes.

**Resultado:** validación técnica de esta auditoría completada con los límites señalados; no equivale a validación del despliegue real ni a aprobación jurídica. Siguen pendientes aprobación institucional de documentos, decisiones jurídicas y de proveedores, verificación de infraestructura y restauración productiva, análisis de tecnologías externas y revisión manual de accesibilidad. La Fase 12.2 no se ha iniciado.
