# Servicios externos y despliegue

| Servicio | Evidencia | Situación / decisión |
|---|---|---|
| Hosting y PostgreSQL | Proyecto usa PostgreSQL/Prisma; producción no examinada | Proveedor, ubicación España/UE y contrato de encargo pendientes. |
| Almacenamiento de archivos y backups | Directorios configurables `MEDIA_ASSET_DIR` e `INSTITUTION_ASSET_DIR` | Proveedor, ubicación, cifrado, retención, recuperación y acceso pendientes. |
| SMTP | Nodemailer, Mailpit local de prueba; SMTP externo exige autenticación y TLS según `src/modules/auth/mail.ts` | Operador real, metadatos, soporte, subencargados y transferencias por confirmar. |
| YouTube / Vimeo | Integraciones existentes | Verificar rol, cookies, condiciones, datos recibidos, transferencias y consentimiento; no asumir que nocookie/DNT elimina obligaciones. |
| Cuestionarios y empleo | URLs externas HTTPS configuradas; no se solicitan desde servidor según documentación | Identificar cada destino, responsable, categorías, aviso y transferencia antes de habilitar; datos no se recogen automáticamente por Conecta. |
| Analítica/CDN/monitorización | Sin proveedor confirmado | Revisar despliegue y contratos, no afirmar ausencia. |

Contratación: inventariar responsable/encargado, art. 28, subencargados y autorización, ubicación de datos y copias, accesos de soporte remotos, transferencias capítulo V (incluida evaluación y salvaguardas cuando procedan), TLS, cifrado de copias y claves, privilegios, MFA, secretos, parches, incidentes, restauración ensayada, retención/supresión y salida del proveedor. Alojamiento UE no elimina por sí solo accesos o transferencias internacionales. No se ha probado backup o restauración productiva.
