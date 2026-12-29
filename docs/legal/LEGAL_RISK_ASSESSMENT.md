# Riesgos preliminares

Valoración cualitativa sin medición de probabilidad ni pruebas productivas. Alta indica atender antes de datos reales; no representa hallazgo de explotación.

| Prioridad | Riesgo | Control existente / acción pendiente |
|---|---|---|
| Alta | Acceso indebido a perfiles o permisos | `requireAdmin`, control de sesión; validar roles por función, MFA y revisión periódica. |
| Alta | Revelación de formación o inferencia de categorías especiales | Titularidad por `userId`; evaluar temas, población, informes y necesidad; limitar exposición. |
| Alta | Fuga de archivos privados | APIs protegidas y almacenamiento privado; verificar permisos del despliegue, copias y licencias. |
| Alta | Sesiones y recuperación vulneradas | Caducidad, revocación, límites y cookie; TLS/proxy, MFA y secreto por validar. |
| Alta | Conservación excesiva en BD, logs, CSV y backups | No hay plazos confirmados; política, bloqueo y eliminación verificable pendientes. |
| Alta | Pérdida de datos o backup inseguro | Persistencia local prevista; no hay evidencia de restauración productiva, cifrado ni frecuencia. |
| Alta | Proveedores externos y transferencias | Carga diferida; consentimiento/base, contratos y acceso internacional pendientes. |
| Alta | Falta de información y derechos | No hay políticas específicas aprobadas ni flujo de solicitudes; establecer canal, responsables y plazos. |
| Alta | Acceso de menores | Requisito 18+ comunicado; no se identificó comprobación de edad en alta; definir medida proporcionada sin DNI por defecto. |
| Media | Registro de contenido sensible innecesario | Esquema no solicita datos especiales explícitos; textos, cursos, respuestas y archivos pueden revelarlos. Minimizar y revisar. |
| Media | Logs y exportaciones | Auditar qué retienen proxy, proveedor y operador; no se examinó producción. |
| Media | Accesibilidad insuficiente | Tests históricos no equivalen a auditoría manual ni certificación; revisar con tecnologías de apoyo. |

## EIPD
El progreso individual, temática de formación, personas potencialmente vulnerables y terceros pueden elevar el riesgo, incluso sin campos especiales. No conocemos población, volumen, categorías, decisiones automatizadas ni destinos: no es posible concluir obligatoriedad ni exención. Completar análisis art. 35 y listas AEPD antes del tratamiento real; realizar EIPD si hay alto riesgo probable, y consulta previa art. 36 si persiste alto riesgo sin mitigación suficiente.

## DPD
Examinar la entidad completa, no solo el portal: art. 37 RGPD (autoridad pública, observación habitual/sistemática a gran escala o categorías especiales a gran escala como actividad principal) y art. 34 LOPDGDD, incluidos centros docentes en niveles regulados. No hay datos suficientes para obligación ni exención; confirmar enseñanzas, escala, actividad principal y designación existente. Si se designa, publicar datos de contacto y comunicar a autoridad según norma. Correo general no es prueba de DPD.
