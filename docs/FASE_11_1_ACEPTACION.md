# Fase 11.1 · Matriz de aceptación de seguridad

| # | Criterio | Estado | Evidencia |
|---:| --- | --- | --- |
| 1 | Login, logout, caducidad y revocación | Verificado | Suite HTTP: login, logout, sesión expirada, revocación por cambio de contraseña y baja. |
| 2 | Contraseña temporal y recuperación one-shot | Verificado | HTTP bloquea rutas directas con contraseña temporal; prueba recuperación concurrente, expiración y token consumido. |
| 3 | Cookies, origen y CSRF | Verificado parcialmente | Better Auth configura HttpOnly/Lax/Secure por entorno; HTTP rechaza Origin ajeno. No se probó navegador detrás de proxy TLS. |
| 4 | Cuotas y roles | Verificado | Límites SQL persistentes y Better Auth; APIs administrativas rechazan anónimo y USER. |
| 5 | Usuarios, settings, media, formación, empleo e informes | Verificado | Suites HTTP existentes ejercitan permisos de cada módulo, validación y auditoría. |
| 6 | Titularidad de historial e intentos | Verificado | Consultas filtran por `userId`; intentos se cargan por titular, curso y lección. Integración prueba aislamiento. |
| 7 | Archivo privado, traversal y Range | Verificado | Suite multimedia cubre sin sesión/contexto, archivado, GET/HEAD, rangos válidos/inválidos; UUID, `O_NOFOLLOW`, tipo y tamaño. |
| 8 | Carga y archivos malformados | Verificado | Límites HTTP; pruebas de formato, contenido, cancelación, cuota y reconciliación. No se ejecuta contenido subido. |
| 9 | URL externa y SSRF | Verificado en los flujos probados | Cuestionarios/empleo HTTPS; YouTube/Vimeo allowlist; servidor no solicita destinos. Riesgos de phishing/terceros y proveedores reales pendientes. |
| 10 | CSV, autorización y fórmulas | Verificado | Unitarias e integración comprueban escape, límites, campos, auditoría y 401/403. |
| 11 | Cabeceras HTTP | Verificado | Página, probes y endpoint media: `X-Powered-By` ausente; nosniff, anti-frame, CSP parcial, Referrer y Permissions presentes. |
| 12 | Secretos y configuración local | Verificado localmente | `.env` modo 600, ignorado/no versionado; comparación de valores privados con repo/build sin coincidencias. No acredita despliegue futuro. |
| 13 | Dependencias | Verificado en fecha de ejecución | `npm audit`: cero hallazgos conocidos el 20-12-2026. Repetir antes del release. |
| 14 | Prisma y regresión MVP | Verificado | Diez migraciones en DB efímera; 94 unitarias, 71 integraciones, TypeScript, ESLint y Webpack. |
| 15 | Pentest independiente, producción, carga y revisión manual | Pendiente | No se realizaron pruebas destructivas ni contra sistemas externos. |
| 16 | MFA de administradores | Pendiente | Riesgo residual; requiere implementación y decisión institucional posterior. |

## Riesgos residuales

- CSP no restringe `script-src`/`default-src` para conservar hidratación Next; nonces requieren trabajo adicional.
- TLS, HSTS, proxy, SMTP, MFA, retención de logs/copias y configuración productiva no se modificaron ni verificaron.
- No se probaron proveedores reales ni servicios de producción.
- `npm audit` es una consulta puntual; axe no sustituye revisión manual ni certifica seguridad.

Ver [SECURITY_AUDIT.md](SECURITY_AUDIT.md) para evidencia y recomendaciones.
