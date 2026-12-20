# Administración de ofertas de empleo · Fase 9.1

## Alcance

El MVP permite que cuentas administradoras gestionen ofertas en `/admin/empleo`. Las personas participantes podrán consultar un catálogo público en la fase 9.2, que está pendiente. Cada oferta contiene puesto, organización, ubicación, modalidad presencial/híbrida/remota, jornada completa/parcial/otra, descripción, requisitos y URL HTTPS. Tipo de contrato, beneficios y fecha límite son opcionales. No se exige ningún campo opcional para publicar.

La postulación se realiza en el sitio externo configurado por la administración. Hechos Conecta no recoge CV, respuestas ni datos de candidaturas, no realiza peticiones a esa URL, no envía correos de contratación y no determina resultados de selección.

## Estados y flujo

- **Borrador**: se crea y edita; contiene la oferta aún no publicada.
- **Publicada**: se muestra como publicada y puede editarse. Los cambios quedan auditados.
- **Retirada**: vuelve a borrador; se borra `publishedAt` y deja de estar publicada.
- **Archivada**: se conserva para historial y no se puede volver a editar ni publicar.

Recorrido administrativo: crear → guardar borrador → previsualizar → publicar → editar → retirar → archivar. Publicar requiere el contenido obligatorio completo y válido. Retirar y archivar piden confirmación en interfaz. Las operaciones de estado usan transacciones y bloqueo de fila.

## API administrativa

Todas las rutas requieren sesión activa, cuenta ADMIN sin cambio temporal de contraseña pendiente. Las escrituras comprueban origen, JSON, tamaño y límite de frecuencia. El servicio vuelve a comprobar autorización dentro de su transacción.

| Método y ruta | Uso |
| --- | --- |
| `GET /api/admin/empleo?q=&status=&mode=&schedule=&sort=&dir=&page=&size=` | Lista filtrada, ordenada y paginada desde PostgreSQL. `size` admite 20, 50 o 100. |
| `GET /api/admin/empleo/{uuid}` | Consulta administrativa de una oferta. |
| `POST /api/admin/empleo` | Crea borrador. |
| `POST /api/admin/empleo/{uuid}` | Edita borrador o publicada. Archivadas no se editan. |
| `POST /api/admin/empleo/{uuid}/publish` | Publica un borrador validado. |
| `POST /api/admin/empleo/{uuid}/withdraw` | Retira una publicada y la devuelve a borrador. |
| `POST /api/admin/empleo/{uuid}/archive` | Archiva la oferta, conservando la fila. |

El cuerpo de alta/edición contiene `title`, `organization`, `location`, `mode` (`ONSITE`, `HYBRID`, `REMOTE`), `schedule` (`FULL_TIME`, `PART_TIME`, `OTHER`), `description`, `requirements`, `applicationUrl`; `contractType`, `benefits` y `deadline` son opcionales o `null`. Las respuestas incluyen `responsibleAdmin` para la interfaz administrativa. No hay endpoint público en esta subfase.

## Seguridad y auditoría

La URL se valida sintácticamente como HTTPS, sin usuario/contraseña, controles, espacios, barras invertidas ni marcas HTML. El servidor no abre, resuelve ni consulta dominios que introduzca una persona administradora. La vista previa solo crea un enlace seguro al hacer clic, con `target=_blank`, `rel=noopener noreferrer` y `referrerPolicy=no-referrer`.

Las altas, cambios, publicaciones, retiradas y archivados generan eventos `employment.offer-*` en `AuditLog`; metadata incluye el UUID y estados anterior/nuevo cuando corresponde, sin duplicar la descripción. Las referencias a la cuenta responsable usan `ON DELETE RESTRICT`. Las filas archivadas se conservan.

## Datos y migración

`EmploymentOffer` se incorpora en `202612220001_employment_offers`; no modifica las nueve migraciones anteriores. Consulta la definición en [DATABASE.md](DATABASE.md). Fecha límite se persiste como DATE y los instantes como `TIMESTAMPTZ(3)`.

## Límites y siguientes fases

La fase 9.2 implementará el catálogo público si se aprueba. No incluye formulario interno de candidatura, currículum, seguimiento de candidatos, automatizaciones, integraciones ni recomendaciones. Los administradores deben verificar el destino antes de publicarlo; la aplicación valida formato HTTPS, pero no garantiza reputación ni contenido del sitio externo.
