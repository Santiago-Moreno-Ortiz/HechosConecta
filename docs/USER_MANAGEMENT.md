# Gestión administrativa de usuarios

## Comprobación desde el navegador

1. Inicia sesión con tu cuenta administrativa y abre **Administración → Gestión de usuarios**. Las cifras superiores cuentan participantes de toda la asociación. El listado incluye también administradores y empieza con 20 cuentas por página.
2. Pulsa **Nuevo usuario**, introduce un correo ficticio, opcionalmente un nombre, y confirma. Copia la contraseña en el momento de la entrega privada. Al cerrar la ventana desaparece de la interfaz. Si usas el portapapeles, bórralo después de la entrega.
3. Escribe el nombre o correo, selecciona los filtros y pulsa **Aplicar**. En **Ver detalle** aparecen alta, último acceso, caducidad e historial reciente. Usa **Editar participante** para modificar el nombre. Un cambio de correo requiere tu contraseña, invalida la activación anterior y genera credenciales individuales nuevas.
4. Para impedir el acceso, selecciona **Desactivar participante** y confirma. La baja conserva la cuenta y el historial. **Reactivar participante** y **Renovar credenciales** piden la contraseña administrativa actual. Entrega la nueva contraseña por un canal privado. Las sesiones y enlaces de recuperación anteriores quedan invalidados.
5. Para probar una importación, descarga la plantilla desde **Importar usuarios**. Añade participantes ficticios y selecciona **Validar archivo**. Revisa cada registro y confirma únicamente cuando estés conforme. Después del alta, busca al participante, abre su detalle y renueva las credenciales para entregarlas individualmente.
6. Aplica los filtros deseados y pulsa **Exportar usuarios**. La descarga incluye los participantes coincidentes de todas las páginas. Custodia el fichero según el procedimiento de la asociación.

## Estados y consultas

Los cuatro grupos de participantes son excluyentes. La baja tiene prioridad. Entre los habilitados, una fecha temporal nula significa contraseña personal, una fecha futura indica cambio pendiente y una fecha pasada o igual al momento de la consulta indica caducidad. La activación individual sigue visible en el detalle de una cuenta desactivada. Nunca se incluyen administradores en los indicadores.

El servidor filtra y ordena en PostgreSQL. El ID desempata los resultados. El último acceso es la fecha máxima del evento login.success asociado al usuario. Sin evento se muestra «Sin registrar». El listado y el recuento utilizan la misma instantánea transaccional. La consulta del historial devuelve hasta 25 eventos relacionados.

## Contratos

Todas las rutas siguientes cuelgan de /api/admin/users. Requieren sesión administrativa vigente con contraseña personal. Las escrituras requieren Origin del sitio. Los formularios usan JSON con campos estrictos. La importación usa el archivo original como cuerpo text/csv.

| Método y ruta relativa | Entrada o resultado |
| --- | --- |
| GET raíz | q, role, state, activation, sort, dir, page y size. Devuelve filas y total. Tamaños 20, 50 y 100. |
| GET /stats y /{id} | Indicadores globales o detalle con historial. |
| POST raíz | email y name opcional. Alta de participante y entrega única de credenciales. |
| PATCH /{id} | name y email. adminPassword obligatorio al cambiar el correo. |
| POST /{id}/deactivate | Objeto vacío tras confirmación. |
| POST /{id}/reactivate y /{id}/reset-temporary-password | adminPassword. Devuelven contraseña temporal y caducidad una vez. |
| GET /import/template | Plantilla CSV para Excel. |
| POST /import/preview | Validación del archivo, sin altas. |
| POST /import/confirm?offset=N | Relectura del archivo completo y confirmación de hasta diez registros a partir del desplazamiento. |
| GET /export | CSV de participantes con los filtros del listado, máximo 5000. |

## Importación y exportación

Encabezado exacto nombre,email o nombre;email. Se detecta el separador por el encabezado. Se acepta UTF-8 con o sin BOM, delimitadores dentro de campos entrecomillados, comillas dobles escapadas y saltos de línea internos. Los números de registro incluyen el encabezado y se refieren a registros lógicos. Se omiten líneas vacías. El máximo es 1 MiB y 500 participantes, con nombre de hasta 100 caracteres y correo de hasta 254. Los campos adicionales se rechazan. El primer registro válido de cada correo tiene prioridad.

La confirmación ejecuta altas secuenciales, con una transacción por participante y restricción única en el correo. Si se interrumpe la operación, vuelve a validar el archivo. Los registros ya creados aparecerán como existentes. Cada alta importada tiene una contraseña aleatoria que se descarta y el estado de cambio pendiente. No se envían invitaciones ni contraseñas masivas. Sigue disponible la recuperación privada de la fase 2.

La descarga usa UTF-8 con BOM, separador punto y coma, campos entrecomillados y protección contra interpretación de fórmulas. La auditoría registra recuento y filtros generales, omitiendo el texto de búsqueda. Las respuestas con datos administrativos y credenciales tienen caché deshabilitada.

## Implementación y seguridad

src/modules/users contiene consultas, políticas de edición e importación y tratamiento de CSV. La ruta HTTP comprueba permisos, origen, tipo y tamaño de cuerpo y límites de frecuencia. Las mutaciones reutilizan requireAdmin, el cliente transaccional, el hash configurado en Better Auth, createMember, deactivate y AuditLog. Las operaciones de credenciales bloquean las filas implicadas y actualizan la cuenta, revocaciones e historial en una sola transacción. Las modificaciones están restringidas al rol user. El módulo carece de una operación de eliminación física.

## Pruebas y alcance

Con PostgreSQL, Mailpit y Node 24 activos, ejecuta npm test, npm run build y npm run test:integration. Para añadir la navegación real usa HECHOS_VISUAL_TEST=1 npm run test:integration con Google Chrome disponible. Los ensayos usan una base nueva y datos ficticios. El conjunto de 400 participantes verifica consultas y exportación. La medición de carga concurrente queda para la fase de calidad integral.
