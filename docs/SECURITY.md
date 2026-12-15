# Seguridad y protección de datos

## Controles de la base técnica

El desarrollo utiliza datos ficticios. La base escucha en loopback. Las credenciales individuales del entorno de desarrollo se guardan en .env local con acceso restringido. Git y Docker excluyen secretos, medios y copias. Evitar volcar Compose interpolado o el entorno en incidencias. Las sondas públicas solo devuelven un estado y desactivan la caché. La consulta de disponibilidad tiene límites de espera.

## Controles previstos antes de abrir el servicio

- Acceso por invitación de ADMIN. En fase 2 validar los modelos y el flujo oficial de Better Auth. Aplicar hash de contraseñas apropiado, tokens de activación y recuperación aleatorios, de un solo uso y con caducidad. Si se usa una contraseña temporal, será individual y de cambio obligatorio. Limitar intentos y evitar enumeración de cuentas.
- Verificar sesión, rol ADMIN y titularidad de datos en el servidor para cada operación protegida. Denegar por defecto. Proteger sesiones con HTTPS, cookies seguras y revocación. Evaluar CSRF en mutaciones.
- Separar almacenamiento privado y contenido público. Validar formato, tamaño y contenido de archivos. Asignar identificadores propios y comprobar autorización antes de servirlos. Integrar solo proveedores de vídeo autorizados y prohibir HTML arbitrario.
- Registrar accesos administrativos, cambios de permisos y publicaciones. Restringir lectura de auditoría, limitar conservación y excluir contraseñas, tokens y respuestas formativas innecesarias. Probar recuperación de copias y separar credenciales y permisos de producción.

## Validación institucional

Antes de incorporar personas reales, la asociación validará las políticas legales y procedimientos de protección de datos. Deberá identificar responsable y encargados, fines y base jurídica por tratamiento, informar a las personas interesadas, limitar recogida y plazos, gestionar ejercicio de derechos y documentar medidas de seguridad. Revisar contratos y transferencias con proveedores de vídeo, correo y alojamiento. Evaluar riesgos y necesidad de evaluación de impacto. Preparar un procedimiento de brechas con valoración de riesgo y notificación a la autoridad cuando proceda, en lo posible dentro de 72 horas desde que se tenga constancia. Aplicar el deber de confidencialidad y valorar el bloqueo de datos cuando corresponda. [RGPD, artículos 5, 6, 13, 25, 28 y 32–35](https://eur-lex.europa.eu/eli/reg/2016/679/oj) · [LOPDGDD, artículos 5 y 32](https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673)
