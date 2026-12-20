# Auditoría de seguridad del MVP · Fase 11.1

**Alcance:** rama `feat/employment-portal`, commit base `d2e1f45`. Revisión local; no se tocaron DNS, servidores ni cuentas externas. Las pruebas de base de datos usan bases efímeras `hechos_test_*`, datos ficticios y las diez migraciones actuales. No se mostraron secretos.

## Hallazgos

| ID | Criticidad | Hallazgo y evidencia | Corrección / riesgo residual |
| --- | --- | --- | --- |
| S11-01 | Baja · corregido | La respuesta HTML de `/login` exponía `X-Powered-By: Next.js` y no enviaba cabeceras generales `nosniff`, anti-frame ni política de referente. Observado por HTTP antes del cambio. | Se desactivó `poweredByHeader` y se añadieron cabeceras globales. HTTP de página, probes y endpoint de medios verifica los valores. CSP no define `script-src`: Next usa scripts inline; una CSP de nonce estricta queda pendiente. |
| S11-02 | Informativo · residual | Compose solo define PostgreSQL y Mailpit ligados a loopback; no define proxy TLS ni servicio web de producción. | El despliegue requiere TLS, HSTS en el proxy, cerrar Mailpit, restringir PostgreSQL y configurar SMTP institucional. Nada de esto se aplicó a infraestructura externa. |
| S11-03 | Medio · pendiente | ADMIN no tiene MFA. Las sesiones y controles de contraseña se aplican, pero el compromiso de una credencial administrativa mantiene riesgo de acceso al panel. | Recomendado antes de incorporar datos reales; no se implementó en esta fase. |
| S11-04 | Bajo · residual | Los errores de DB se muestran genéricos al navegador; Next puede registrar trazas técnicas al renderizar el error. Una prueba inducida mostró modelo/código Prisma solo en salida de servidor, no en el cuerpo HTTP. | Restringir acceso y retención de logs. No se observaron credenciales en esos mensajes. |
| S11-05 | Informativo | `npm audit` consultó el registro el 20-12-2026 y reportó cero vulnerabilidades conocidas. | Es una fotografía temporal; repetir antes del despliegue. No se actualizaron dependencias. |

No se reprodujo acceso entre usuarios, bypass de rol, acceso a medio privado por UUID, reutilización de recuperación, ataque de origen o acceso de participante a informes en las suites ejecutadas. Es evidencia negativa limitada, no prueba de ausencia de fallos.

## Superficies auditadas

### Identidad y sesión

Se revisaron Better Auth y Prisma, login/logout, revocación, expiración fija de ocho horas, cuentas inactivas, contraseña temporal y recuperación de un solo uso. Las mutaciones de autenticación exigen origen exacto y JSON. Cookies Better Auth se configuran `HttpOnly`, `SameSite=Lax` y `Secure` con `NODE_ENV=production` o URL HTTPS. Hay cuotas persistidas SQL/HMAC y límites de Better Auth. Integración HTTP probó login correcto/incorrecto, ruta directa sin sesión, expiración y revocación, contraseña temporal, recuperación concurrente y origen ajeno.

### Autorización e IDOR

Páginas y servicios reutilizan `requirePasswordChanged`, `requireActiveUser` y `requireAdmin`. Se comprobaron separación ADMIN/USER y titularidad de historial/intentos. Usuarios, personalización, multimedia, formación/evaluaciones, empleo e informes vuelven a comprobar permisos en el servidor. Medios de participantes requieren vínculo a curso publicado; empleo requiere publicación y vigencia. Las suites HTTP rechazaron accesos anónimos, rol participante y recursos ajenos/no publicados.

### Archivos, medios y enlaces

Uploads tienen límites por tipo y cuerpo, reserva de cuota, cancelación, lease y reconciliación. Los validadores inspeccionan formatos; no ejecutan archivos. IDs UUID se resuelven dentro de almacenamiento privado; aperturas usan `O_NOFOLLOW` y verifican archivo regular y tamaño. Entrega exige sesión/contexto y cubre GET/HEAD/Range. Subtítulos se validan como WebVTT.

YouTube/Vimeo aceptan hosts y formatos de ID permitidos y se convierten en plantillas fijas bajo demanda. Cuestionarios y postulaciones exigen HTTPS y el servidor no solicita esos destinos. Persisten riesgos de phishing y contenido de terceros; la aprobación institucional de proveedores sigue pendiente. No se probó un proveedor real.

CSV administrativo requiere ADMIN, limita a 5000 filas/20 MiB y 12 descargas por minuto, registra solo metadatos y antepone escape a celdas que podrían ser fórmulas. Las pruebas verifican que no incluye campos de credenciales ni rutas de almacenamiento.

### Configuración, secretos y dependencias

`.env` local tenía modo `600`, está ignorado y no aparece en el índice Git. Se compararon los tres valores privados no vacíos de DB/auth contra el proyecto y artefactos del build; no hubo coincidencias. Los valores no se imprimieron. Compose liga los puertos PostgreSQL/Mailpit a loopback. Esto no verifica una futura infraestructura.

`npm audit` terminó sin vulnerabilidades conocidas (consulta del 20-12-2026). No se cambiaron versiones. Prisma validó el esquema y el runner aplicó diez migraciones a PostgreSQL aislado; no se añadieron ni alteraron migraciones.

## Corrección de cabeceras

`next.config.mjs` desactiva `X-Powered-By` y aplica:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY` y CSP `frame-ancestors 'none'`
- `Referrer-Policy: strict-origin-when-cross-origin`
- CSP: `object-src 'none'; base-uri 'self'; form-action 'self'`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

El test HTTP verifica `/login`, `/api/health`, `/api/ready` y un error de medios sin sesión. CSP no define `default-src` ni `frame-src`, así que los iframes YouTube/Vimeo siguen pudiendo cargar tras la acción explícita del participante. La falta de `script-src` conserva la hidratación actual; una política con nonces requiere trabajo adicional.

## Validación ejecutada

- `npm test`: 94/94.
- `npm run test:integration`: 71 aprobadas y 9 comprobaciones de navegador omitidas en modo general; incluyó identidad, multimedia, formación, intentos, empleo, panel, informes, cabeceras y persistencia en PostgreSQL aislado.
- Prisma válido; diez migraciones en DB efímera.
- TypeScript, ESLint y build de producción Webpack correctos.
- `npm audit`: 0 vulnerabilidades conocidas.
- `git diff --check`.

Las suites Chrome visual de fases anteriores no se repitieron, salvo la comprobación HTTP de cabeceras. No se realizó revisión manual WCAG ni prueba de carga.

## Recomendaciones previas a producción

1. Configurar HTTPS, HSTS, proxy y límites de solicitud/tiempo; comprobar cookies Secure detrás del proxy.
2. Añadir MFA administrativa y revisar recuperación de acceso privilegiado.
3. Sustituir Mailpit por SMTP institucional TLS y validar remitente.
4. Definir acceso/retención de logs, auditoría y copias; probar restauración.
5. Repetir auditoría de dependencias y configuración antes del release.
6. Completar revisión manual de accesibilidad y evaluación independiente sobre entorno autorizado.

Esta revisión no certifica la aplicación ni garantiza ausencia de vulnerabilidades.
