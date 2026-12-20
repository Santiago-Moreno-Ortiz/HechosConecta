# Seguridad y protección de datos

## Controles de la base técnica

El desarrollo utiliza datos ficticios. La base escucha en loopback. Las credenciales individuales del entorno de desarrollo se guardan en .env local con acceso restringido. Git y Docker excluyen secretos, medios y copias. Evitar volcar Compose interpolado o el entorno en incidencias. Las sondas públicas solo devuelven un estado y desactivan la caché. La consulta de disponibilidad tiene límites de espera.

La Fase 11.1 añadió en Next.js `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, una CSP para encuadre, objetos, origen base y formularios, y `Permissions-Policy` que deniega cámara, micrófono y geolocalización. Se ocultó `X-Powered-By`. Se comprobaron páginas y endpoints por HTTP. La CSP no restringe scripts: Next usa scripts inline para hidratar la aplicación y una política de nonce requiere diseño y pruebas separados. No se configura HSTS en Next porque la terminación TLS depende del proxy de producción.

## Controles previstos antes de abrir el servicio

- Se verificaron alta privada, permisos ADMIN/USER, hash, expiración de temporales, cookies, revocación, límites persistentes, origen y recuperación de un solo uso. Auditoría guarda tipo, resultado, fecha y referencias internas. Los fallos de login se registran sin correo y con cuota temporal.
- Antes de producción, implantar MFA para administradores, cerrar el acceso a Mailpit, configurar SMTP institucional y acordar plazos y purga de auditoría, contadores, mensajes y copias. El acceso a los registros debe estar restringido a personal autorizado.
- Separar almacenamiento privado y contenido público. Validar formato, tamaño y contenido de archivos. Asignar identificadores propios y comprobar autorización antes de servirlos. Integrar solo proveedores de vídeo autorizados y prohibir HTML arbitrario.
- Registrar accesos administrativos, cambios de permisos y publicaciones. Restringir lectura de auditoría, limitar conservación y excluir contraseñas, tokens y respuestas formativas innecesarias. Probar recuperación de copias y separar credenciales y permisos de producción.

## Validación institucional

Antes de incorporar personas reales, la asociación validará las políticas legales y procedimientos de protección de datos. Deberá identificar responsable y encargados, fines y base jurídica por tratamiento, informar a las personas interesadas, limitar recogida y plazos, gestionar ejercicio de derechos y documentar medidas de seguridad. Revisar contratos y transferencias con proveedores de vídeo, correo y alojamiento. Evaluar riesgos y necesidad de evaluación de impacto. Preparar un procedimiento de brechas con valoración de riesgo y notificación a la autoridad cuando proceda, en lo posible dentro de 72 horas desde que se tenga constancia. Aplicar el deber de confidencialidad y valorar el bloqueo de datos cuando corresponda. [RGPD, artículos 5, 6, 13, 25, 28 y 32–35](https://eur-lex.europa.eu/eli/reg/2016/679/oj) · [LOPDGDD, artículos 5 y 32](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673)

## Gestión de usuarios

Las escrituras de gestión requieren el origen configurado y rol administrativo comprobado en servidor. Cambio de correo, reactivación y renovación verifican la contraseña actual del administrador, bloquean la cuenta afectada y revocan sesiones y verificaciones. El módulo limita escrituras y lotes por administrador. El CSV descargado contiene datos personales: su acceso, entrega, conservación local y eliminación requieren procedimientos aprobados por la asociación. La auditoría omite correos, términos de búsqueda, ficheros y credenciales. La interfaz borra la contraseña temporal al cerrar su ventana. [Procedimiento de uso](USER_MANAGEMENT.md)

## Recursos institucionales

La API administrativa verifica sesión, rol, origen y límites de carga antes de aceptar imágenes. Los IDs se validan como UUID y las imágenes se verifican y recodifican con tamaños de entrada y salida acotados. Las rutas privadas verifican la titularidad del borrador. Las rutas públicas comprueban referencias vigentes y fijan el tipo de contenido. Publicación, historial y auditoría usan la misma transacción. Los enlaces permiten solo HTTP y HTTPS y los tokens reciben hexadecimales de seis dígitos. [Controles de personalización](INSTITUTIONAL_CUSTOMIZATION.md)

## Biblioteca privada

Las mutaciones de la biblioteca comprueban rol, sesión, origen y cuotas. La entrega verifica autorización antes de resolver el UUID de almacenamiento o contestar con metadatos de rangos. Los archivos subidos se validan con límites de espacio, CPU, tiempo y tamaño. Las plantillas de proveedores externos se construyen a partir de identificadores permitidos sin realizar peticiones del servidor a URLs proporcionadas. [Controles de multimedia](MEDIA_MANAGEMENT.md)

## Recursos de formación

La entrega de archivos a participantes requiere una sesión activa sin contraseña temporal y una relación con un curso publicado: portada del curso, vídeo o documento de lección, o portada o subtítulo del vídeo referenciado. Los borradores y cursos archivados no conceden acceso. El servidor verifica los permisos administrativos en cada mutación y registra auditoría. [Guía](TRAINING.md)

## Límites antes de producción

La prueba de dependencias ejecutada el 20-12-2026 devolvió cero avisos conocidos en el lockfile. Es una fotografía temporal y debe repetirse antes del despliegue. La aplicación local no configura proxy TLS, HSTS, DNS, retención y acceso a logs/copias ni SMTP institucional. Mailpit se limita a loopback en Compose, pero no es un servicio de producción. MFA administrativa y revisión institucional/legal siguen pendientes. No se inspeccionaron ni cambiaron sistemas externos. Ver [evidencia de Fase 11.1](SECURITY_AUDIT.md).
