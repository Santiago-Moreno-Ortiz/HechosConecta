import type { legalTypes } from "./contracts";
type LegalType = (typeof legalTypes)[number];
export const legalSources = "https://hechos.eu/aviso-legal/\nhttps://hechos.eu/politica-privacidad/\nhttps://hechos.eu/politicacookies/\nhttps://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX%3A32016R0679\nhttps://www.boe.es/eli/es/lo/2018/12/05/3/con\nhttps://www.boe.es/eli/es/l/2002/07/11/34/con\nhttps://www.aepd.es/guias/guia-cookies.pdf";
const pending = "BORRADOR INTERNO — pendiente de revisión y aprobación institucional. No publicar.\n\n";
export const templates: Record<LegalType, string> = {
  NOTICE: pending + `Identidad y contacto
Titular previsto: ASOCIACIÓN HECHOS. [PENDIENTE: confirmar representación, datos registrales vigentes, dominio de la plataforma y contacto]. Los datos de la web institucional se encuentran en el panel de identidad y requieren confirmación.

Servicio
Hechos Conecta es una plataforma privada de formación gratuita para personas de 18 años o más. El alta de cuentas la gestiona personal administrador autorizado. [PENDIENTE: analizar la aplicación concreta de la LSSI y completar la información obligatoria que corresponda].

Responsabilidad y contenidos
[PENDIENTE: revisar condiciones de responsabilidad, disponibilidad, enlaces externos y propiedad intelectual con la entidad].`,
  PRIVACY: pending + `Responsable y contacto
Responsable previsto: ASOCIACIÓN HECHOS. [PENDIENTE: confirmar responsable, representación, contacto para derechos y datos de DPD cuando proceda]. El correo general no se identifica por defecto como contacto del DPD.

Finalidades y datos
Las operaciones previstas incluyen gestión de cuentas, acceso y seguridad, recuperación por correo, preferencias, formación, progreso y atención de solicitudes. Pueden tratarse nombre, correo, credenciales protegidas, datos de sesión y registros de actividad. [PENDIENTE: contrastar cada operación, categorías, origen y destinatarios reales; revisar inferencias sensibles por el contenido].

Bases jurídicas y origen
[PENDIENTE: decidir y justificar la base jurídica de cada finalidad y la información aplicable cuando los datos no se hayan obtenido directamente de la persona, conforme a los artículos 13 y 14 RGPD]. No se presume que todo tratamiento requiera consentimiento.

Destinatarios, transferencias y conservación
[PENDIENTE: identificar alojamiento, correo, reproductores, cuestionarios y sus funciones; determinar destinatarios, transferencias, garantías y plazos o criterios de conservación]. El alojamiento previsto en España o la UE no descarta por sí solo accesos desde terceros países.

Derechos y reclamaciones
Las personas pueden solicitar acceso, rectificación, supresión, limitación u oposición y portabilidad cuando corresponda; también retirar el consentimiento cuando sea la base aplicable. [PENDIENTE: canal, comprobación proporcionada de identidad, procedimiento y datos de contacto de la AEPD]. La respuesta se gestionará conforme a los plazos y condiciones aplicables del artículo 12 RGPD.`,
  COOKIES: pending + `Tecnologías utilizadas
La plataforma utiliza tecnologías para la sesión y preferencias de tema; la cuenta también puede guardar su preferencia. [PENDIENTE: observar nombres, proveedores, finalidades y duraciones efectivas en el entorno desplegado].

Servicios externos
Los reproductores de YouTube y Vimeo se cargan tras una acción de la persona y pueden conectar con sus proveedores. [PENDIENTE: verificar cookies y comunicaciones, base aplicable, transferencias y necesidad de consentimiento previo; diseñar una alternativa y retirada cuando corresponda]. Los enlaces externos pueden tener políticas propias.

Preferencias
[PENDIENTE: clasificar tecnologías estrictamente necesarias y no exentas, completar información por capas y, cuando proceda, habilitar una elección libre, granular y revocable antes de la carga]. No se asume que la política de cookies de hechos.eu describa este aplicativo.`,
  TERMS: pending + `Acceso y condiciones
La plataforma es gratuita y está destinada a mayores de 18 años. Las cuentas las crean administradores autorizados; no hay registro público libre. [PENDIENTE: confirmar procedimiento proporcionado de verificación de edad y condiciones de acceso, suspensión y baja].

Uso de los materiales
La persona participante debe utilizar su cuenta de manera personal y respetar los derechos sobre contenidos y recursos. Algunos enlaces pueden conducir a servicios de terceros. [PENDIENTE: revisar obligaciones concretas, soporte y disponibilidad con la entidad].

Alcance
El uso de un enlace externo no acredita por sí mismo la presentación o aprobación de un cuestionario. [PENDIENTE: revisar el tratamiento del progreso y las condiciones de los cursos].`,
  INTELLECTUAL_PROPERTY: pending + `Titularidad y licencias
Los materiales, vídeos, imágenes y textos pueden estar sujetos a derechos de sus titulares. El acceso gratuito no implica una licencia general de reproducción o distribución.

[PENDIENTE: identificar los titulares, permisos y licencias aplicables a cada recurso, incluidas imágenes, subtítulos y materiales externos; concretar usos autorizados y canal para reclamaciones].`,
  ACCESSIBILITY: pending + `Accesibilidad y contacto
La plataforma debe facilitar el acceso a sus contenidos y operaciones mediante una interfaz usable por distintas personas y tecnologías de apoyo. [PENDIENTE: determinar la normativa aplicable según financiación y naturaleza del servicio, realizar revisión manual y documentar las barreras conocidas].

[PENDIENTE: definir contacto y procedimiento para solicitar formatos alternativos, comunicar dificultades y obtener asistencia. No declarar una conformidad que no se haya verificado].`,
};
