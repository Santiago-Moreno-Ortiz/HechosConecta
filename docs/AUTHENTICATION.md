# Identidad privada

## Operación local

Con Node 24 activo, prepara el entorno, arranca PostgreSQL y Mailpit, genera el cliente, aplica las migraciones e inicia Next desde la raíz. Los comandos completos están en el [README](../README.md).

1. En un terminal privado del servidor ejecuta `npm run auth:create-admin`. Introduce el correo de prueba (por ejemplo, admin@example.test), nombre, contraseña y confirmación. La contraseña se introduce sin eco. Se requiere acceso autorizado a DATABASE_URL y a la configuración del servidor. Un bloqueo transaccional de PostgreSQL serializa los intentos de bootstrap. El seed solo inicializa SiteSettings.
2. Con la aplicación activa, ejecuta `npm run auth:create-user`. Identifícate como administrador e introduce un correo ficticio distinto (por ejemplo, participante@example.test) y un nombre opcional. El comando abre una sesión, solicita el alta y cierra esa sesión. La contraseña temporal aparece una vez en el terminal. Entrégala por el canal privado autorizado y evita terminales grabados o compartidos.
3. Abre [inicio de sesión](http://127.0.0.1:3000/login) con la cuenta participante. Cambia la contraseña temporal y vuelve a iniciar sesión. Comprueba el acceso a /inicio. /admin requiere ADMIN.
4. Usa /recuperar-contrasena y abre el mensaje en [Mailpit](http://127.0.0.1:8025). SMTP escucha en 127.0.0.1:1025. El enlace abre /restablecer-contrasena. Tras confirmar la contraseña nueva, inicia otra sesión.

En desarrollo, si se abre la aplicación mediante un alias de loopback como `http://localhost:3000`, la navegación se redirige a la dirección configurada en `BETTER_AUTH_URL` antes de mostrar el formulario. El origen de la API debe seguir coincidiendo exactamente con esa dirección. Los alias del equipo comparten el puerto configurado para esta redirección.

## Contratos de servidor

Better Auth 1.7.30 gestiona credenciales, hash, sesiones y verificaciones. El adaptador Prisma oficial recibe el cliente de la transacción exterior. La misma transacción abarca las escrituras de la librería, los cambios de estado y la auditoría. Los bloqueos de fila coordinan login, cambio, recuperación y baja. [Adaptador Prisma](https://better-auth.com/docs/adapters/prisma) · [Next.js](https://better-auth.com/docs/integrations/next)

Los únicos roles son admin (ADMIN) y user (USER). banned indica baja y temporaryUntil indica simultáneamente cambio obligatorio y plazo de validez. La vigencia inicial es de 24 horas, configurable entre 1 y 168. El correo se recorta y pasa a minúsculas antes de comprobar su unicidad. La política admite frases de 12 a 128 caracteres, pegado y gestores. Rechaza claves comunes, secuencias y repeticiones triviales. [Correo y contraseña](https://better-auth.com/docs/authentication/email-password) · [Plugin administrativo](https://better-auth.com/docs/plugins/admin)

Las rutas JSON usan POST, Content-Type application/json y Origin igual al origen configurado. Bajo /api/auth están permitidas sign-in/email, sign-out, change-password, request-password-reset, reset-password, members/create y members/deactivate. Las dos últimas exigen administrador activo con contraseña definitiva. El alta recibe email y name opcional. La baja recibe id, conserva la cuenta y revoca sesiones y recuperaciones. Registro y operaciones generales del plugin quedan cerrados. GET /api/inicio y GET /api/admin verifican la sesión y el estado en servidor.

Las sesiones duran ocho horas con vencimiento fijo. Las cookies son HttpOnly, SameSite=Lax y Secure en producción. La verificación consulta PostgreSQL. Cambiar o recuperar la contraseña revoca todas las sesiones, incluida la actual. El token de recuperación dura quince minutos, tiene un único uso y su identificador se guarda como hash. El enlace lleva el secreto en el fragmento para excluirlo de la URL enviada al servidor. El restablecimiento vuelve a comprobar la cuenta y la contraseña previa. Un fallo SMTP durante la entrega revierte el token. [Sesiones](https://better-auth.com/docs/concepts/session-management)

El límite por cuenta normalizada es de ocho logins cada cinco minutos y cuatro recuperaciones cada quince. Las claves de cuota usan HMAC. También hay una cuota compartida por origen y operación de cien peticiones por minuto. Las ventanas se reabren automáticamente. Las operaciones SQL actualizan los contadores de forma atómica. Las peticiones a Better Auth se reconstruyen con origen conocido y sin cabeceras de IP del navegador. La librería tiene su limitador persistente habilitado. [Límites](https://better-auth.com/docs/concepts/rate-limit)

## Pruebas y puesta en producción

Ejecuta npm test, npm run build y npm run test:integration. La integración crea una base local hechos_test_ con sufijo aleatorio, migra y siembra esa base, inicia el build en un puerto libre y captura correo ficticio en Mailpit. El rol local necesita permiso de creación de bases para esta prueba. Al terminar se conserva la base y se detiene su servidor HTTP. La limpieza de bases de prueba y mensajes requiere autorización.

Para despliegue institucional se requieren HTTPS, secreto aleatorio propio y SMTP real con remitente verificado, credenciales y TLS. Configura BETTER_AUTH_URL con el origen exacto. El entorno local admite captura en loopback. Antes de incorporar personas reales quedan pendientes MFA para administradores, aprobación de plazos de conservación y procedimientos RGPD/LOPDGDD, y revisión de permisos y acceso a copias y registros.
