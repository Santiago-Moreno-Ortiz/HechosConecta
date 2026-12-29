# Finalidades revisadas · Fase 12.3.2

Inspección del código y documentación del repositorio, 25-12-2026. Ninguna fila declara una base definitiva: la asociación debe verificar su papel, necesidad, información facilitada y circunstancias reales. La categoría “necesario” expresa la función técnica, no resuelve por sí sola el artículo 6 RGPD.

| Función real y evidencia | Clasificación y base candidata / pendiente |
| --- | --- |
| Autenticación, sesiones y cuentas: `modules/auth`, `User`, `Session` | Necesarias para acceso y seguridad. Evaluar artículo 6.1.b para prestaciones realmente necesarias o 6.1.f para seguridad, según relación y ponderación; no presumir contrato. |
| Recuperación de acceso por correo: `modules/auth/mail.ts` y `http.ts` | Función necesaria solicitada por la persona; evaluar 6.1.b o 6.1.f y proveedor. No es una suscripción promocional. |
| Notificaciones formativas | No se identificó envío específico en la inspección del código; no crear casilla ni asumir que existe. |
| Progreso: `LessonProgress`, `modules/learning` | Registro funcional existente; determinar necesidad, proporcionalidad, base 6.1.b o 6.1.f, expectativas y plazo. El tema del curso podría permitir inferencias sensibles. |
| Cuestionarios y resultados: modelos `AssessmentAttempt`, `AssessmentAnswer`, enlaces externos de formación | Modelos y gestión existen; el MVP visible puede enlazar cuestionarios externos sin registrar allí sus resultados. No asumir ausencia de datos ni finalidad aplicable a todos los cursos; precisar base, rol y configuración de cada servicio. |
| Tema: `User.theme`, `hc-appearance`, `components/theme/switcher.tsx` | Preferencia funcional elegida por la persona, no consentimiento general RGPD. Tema de cuenta en PostgreSQL; cookie propia para visitantes. Evaluar información y aplicabilidad de la excepción técnica de LSSI en cada contexto. |
| Vídeo local y archivos: `components/media/player.tsx` | Prestación formativa y acceso a contenido; determinar necesidad y base. El progreso puede tratar datos adicionales. |
| YouTube y Vimeo: `ExternalVideo` | Terceros potencialmente sujetos a consentimiento para almacenamiento/acceso en el dispositivo u otras obligaciones según circunstancias. El clic inicia conexión, pero no acredita consentimiento informado para todo seguimiento. Revisar conexiones, tecnologías, alternativas y transferencias; no se ha habilitado aquí una finalidad. |
| Empleo y cuestionarios externos | El portal conserva enlaces externos; identificar destinatarios y función, información y condiciones. No se recopilan candidaturas internas por el enlace según la documentación vigente; verificar configuración real. |
| Auditoría y seguridad: `AuditLog`, límites de acceso | Necesaria técnicamente para control; evaluar 6.1.f o la obligación concreta que proceda, minimización, acceso y retención. No presumir obligación legal general. |
| Analítica, publicidad y marketing | No identificados en código inspeccionado; tampoco se ha auditado exhaustivamente el despliegue ni proveedores. No se habilitan controles ni se afirma ausencia en infraestructura. |

Referencias consultadas el 25-12-2026: [RGPD, arts. 6, 7, 13 y 21](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX%3A32016R0679), [LOPDGDD](https://www.boe.es/eli/es/lo/2018/12/05/3/con), [LSSI, art. 22](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758) y [guía de cookies AEPD, mayo 2024](https://www.aepd.es/guias/guia-cookies.pdf). Esta clasificación requiere revisión jurídica y no autoriza cargar servicios externos sin resolver sus requisitos.
