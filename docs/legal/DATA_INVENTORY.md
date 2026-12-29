# Inventario técnico de datos

Inspección estática 23-12-2026; no se consultaron registros reales ni configuración de producción. El esquema permite datos: no prueba que existan en una instalación.

| Ámbito | Datos y evidencias | Situación |
|---|---|---|
| Identidad | `User`: nombre, correo, rol, estado, tema, fechas; `Account`: credencial hash y campos de tokens posibles | Alta por administración; no hay fecha de nacimiento ni verificación de mayoría de edad identificada. |
| Sesiones | `Session`: token, caducidad, IP y agente posibles; `Verification`, `RateLimit` | Sesiones 8 h, reset 15 min, identificador de verificación hash; IP no necesariamente poblada. |
| Actividad | `LessonProgress`: usuario, lección, posición, duración, intervalos, finalización y actualización | Persistencia asociada al usuario. Tema de curso y patrón pueden revelar información sensible por inferencia. |
| Evaluaciones | `AssessmentAttempt`, `AssessmentAnswer` y `AssessmentReview`: respuestas libres, calificaciones y revisión | Esquema y código existen para fase futura; el MVP usa enlaces externos, sin respuestas ni notas externas incorporadas. No afirmar que la base esté vacía. |
| Gestión y auditoría | `AuditLog`: actor, sujeto, evento, resultado, fecha y metadatos; CSV y reportes administrativos | Exportaciones y copias de destinatarios requieren control y retención propia. |
| Contenidos y archivos | cursos, categorías, lecciones, metadatos multimedia, autor y ficheros privados; `InstitutionVersion` | Un archivo o texto puede incluir datos personales o sensibles no previstos; revisar antes de cargar. |
| Soporte | recuperación por email; no se identificó sistema específico de solicitudes RGPD | Proveedor y registros de correo por confirmar. |
| Empleo | ofertas, responsable administrativo y URL externa | Función preexistente, sin candidaturas internas según docs/EMPLOYMENT.md; alcance pendiente de decisión. |

No se identifican campos de DNI, banca, salud o religión en `User`; texto libre y archivos pueden contenerlos. No recopilar categorías especiales sin necesidad y base de arts. 6 y 9. No se identificaron formularios de derechos ni registro de consentimiento. No se afirma inexistencia de datos en infraestructura, logs o proveedores.

## Ampliación 12.2

El centro legal añade documentos internos versionados, autores, revisores, fechas, fuentes y observaciones; las acciones se registran en AuditLog sin copiar el contenido. Los campos de aprobación están previstos pero las operaciones están bloqueadas. El texto libre podría contener datos personales: minimizarlos y definir acceso y retención antes de uso real.

## Ampliación 12.3.2

El esquema añade catálogo de finalidades opcionales, versiones informativas y evidencias de otorgamiento y retirada vinculadas a `User`, con fecha, método e identificador. El catálogo inicial está vacío y no se activan finalidades reales; una finalidad sintética solo se crea en bases de pruebas aisladas. Los cambios nuevos del tema de cuenta se anotan en `AuditLog`. Los plazos y la base jurídica de cualquier futura finalidad de consentimiento siguen pendientes. Véanse [gestión de consentimiento](CONSENT_MANAGEMENT.md) y [finalidades revisadas](PROCESSING_PURPOSES.md).
