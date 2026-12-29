# Arquitectura legal · sin despliegue

`/admin/cumplimiento-legal` es una ruta administrativa protegida en servidor con `requireAdmin`/`pageUser` y auditoría `AuditLog` existentes, sin duplicar identidad ni roles. En 12.2 muestra estado, identidad, documentos/versiones y decisiones pendientes. Tratamientos, consentimientos/preferencias, solicitudes, tecnologías externas, incidentes, retención y proveedores/transferencias permanecen propuestos para fases posteriores. Reutilizar componentes, tokens, navegación, temas y accesibilidad actuales. Decidir autorización más granular antes de dar acceso a expedientes sensibles: ADMIN genérico no equivale automáticamente a necesidad de conocer.

Separar presentación, aplicación, dominio y repositorios. La identidad estática documentada no sustituye `SiteSettings` editable: definir reconciliación y fuente de verdad antes de mostrar. En 12.1 no había migración ni ruta operativa; en 12.2 existen modelos y ruta para documentos, sin aprobación ni publicación habilitadas.

## Documentos futuros

Tipos: aviso, privacidad, cookies cuando corresponda, condiciones gratuitas, derechos, propiedad intelectual y accesibilidad/contacto. Cada versión tendrá identificador, versión, fecha de elaboración, estado borrador/revisión/aprobado/publicado, responsable de revisión, fecha de publicación nullable e historial de cambios. La aprobación será explícita y trazable por persona autorizada; impedir publicación sin aprobación y verificar revisión de contenido; aprobación no inferida del estado técnico. Evitar almacenar datos sensibles en texto de auditoría. No copiar ni publicar textos institucionales automáticamente.

## Mi cuenta → Privacidad y derechos

En 12.3.1 existe `/cuenta/privacidad` para información general. La lectura de documentos permanece cerrada hasta contar con autorización institucional verificable; el formulario y el seguimiento descritos a continuación siguen pendientes. Ver [portal del participante](PARTICIPANT_PRIVACY_PORTAL.md).

Proponer consulta de documentos publicados y formulario accesible para acceso, rectificación, supresión, limitación, oposición, portabilidad cuando proceda y retirada de consentimientos opcionales, más estado propio. En servidor, comprobar sesión, titularidad de cada solicitud y permisos de operador. Flujo: recepción con fecha y acuse; comprobación proporcionada de identidad cuando haya dudas razonables (sin exigir DNI por defecto); asignación restringida, clasificación, plazo y seguimiento; decisión motivada, entrega segura, cierre y auditoría mínima. Art. 12 RGPD: respuesta sin dilación indebida y en principio un mes; ampliación hasta dos meses adicionales cuando proceda e información dentro del primer mes; revisar excepciones y suspensión por información de identidad. Registrar rechazos y vías de reclamación AEPD. Diseñar acceso, rectificación, bloqueo y retención con asesoría; no borrado automático ahora.

Consentimiento futuro separado por finalidad, versión de información y acción afirmativa; registro de otorgamiento/retiro y bloqueo previo de tecnología cuando corresponda, sin confundir acuse informativo con consentimiento. Incidentes: clasificación, decisión de notificación 72 h cuando corresponda y a interesados si alto riesgo. No se implementan todavía.
