# Portal y administración de empleo · Fases 9.1 y 9.2

## Alcance

El MVP permite que cuentas administradoras gestionen ofertas en `/admin/empleo` y que participantes autenticados consulten oportunidades en `/empleo` y `/empleo/{uuid}`. Cada oferta contiene puesto, organización, ubicación, modalidad presencial/híbrida/remota, jornada completa/parcial/otra, descripción, requisitos y URL HTTPS. Tipo de contrato, beneficios y fecha límite son opcionales. No se exige ningún campo opcional para publicar.

La postulación se realiza en el sitio externo configurado por la administración. Hechos Conecta no recoge CV, respuestas ni datos de candidaturas, no realiza peticiones a esa URL, no envía correos de contratación y no determina resultados de selección. El botón informa que el participante sale del portal, usa una pestaña nueva con `noopener noreferrer` y `no-referrer`, y no envía datos personales. Abrirlo no constituye constancia de candidatura.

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

El cuerpo de alta/edición contiene `title`, `organization`, `location`, `mode` (`ONSITE`, `HYBRID`, `REMOTE`), `schedule` (`FULL_TIME`, `PART_TIME`, `OTHER`), `description`, `requirements`, `applicationUrl`; `contractType`, `benefits` y `deadline` son opcionales o `null`. Las respuestas administrativas incluyen `responsibleAdmin` solo en el área protegida. No hay endpoint JSON público: el catálogo y detalle se renderizan en servidor.

## Portal de participantes · Fase 9.2

Las páginas del catálogo y detalle requieren sesión válida, cuenta activa y contraseña inicial cambiada. El catálogo consulta PostgreSQL con `q`, `modalidad`, `jornada`, `orden` (`recientes` o `antiguas`) y `pagina`; la búsqueda cubre puesto, organización y ubicación. La consulta limita las filas a 12 por página. Solo selecciona ofertas `PUBLISHED` cuya fecha límite no haya vencido, y devuelve campos públicos. El detalle repite las mismas condiciones y selecciona los requisitos, beneficios y enlace externo necesarios; los borradores, archivados, vencidos, UUID inválidos o no encontrados no muestran datos de postulación. La comprobación final de Chrome confirmó que un participante que ya abrió una oferta deja de ver el listado y el botón al retirarla y archivarla.

Next.js puede iniciar el streaming de una página dinámica antes de resolver la consulta del ID. En esas respuestas de detalle no disponible, el servidor evita incluir los datos y el enlace protegido, aunque el estado HTTP puede ser 200 porque se envió antes de completarse la comprobación. Se verificó específicamente el cuerpo de respuestas para ofertas archivadas, borradores, expiradas e IDs inexistentes. El acceso de datos solo selecciona campos públicos y su consulta aplica estado y fecha en PostgreSQL. No se observó filtración en HTML ni en el flujo de participante. Este comportamiento de estado HTTP es una limitación de streaming documentada, no un indicador de que la oferta sea consultable.

Los filtros y enlaces de página se procesan en el servidor. Los mensajes de lista vacía y error son accesibles. El menú del participante enlaza Empleo junto a Inicio, Formación e Historial. Los estilos reutilizan los tokens institucionales y responden a claro/oscuro y móvil/escritorio. En Chrome se comprobó el primer foco de teclado (enlace para saltar al contenido), los controles etiquetados, diálogos de confirmación y mensajes de estado. Axe no detectó incidencias en las combinaciones auditadas, sin afirmar conformidad WCAG global.

## Seguridad y auditoría

La URL se valida sintácticamente como HTTPS, sin usuario/contraseña, controles, espacios, barras invertidas ni marcas HTML. El servidor no abre, resuelve ni consulta dominios que introduzca una persona administradora. La vista previa solo crea un enlace seguro al hacer clic, con `target=_blank`, `rel=noopener noreferrer` y `referrerPolicy=no-referrer`.

Las altas, cambios, publicaciones, retiradas y archivados generan eventos `employment.offer-*` en `AuditLog`; metadata incluye el UUID y estados anterior/nuevo cuando corresponde, sin duplicar la descripción. Las referencias a la cuenta responsable usan `ON DELETE RESTRICT`. Las filas archivadas se conservan.

## Datos y migración

`EmploymentOffer` se incorpora en `202612220001_employment_offers`; no modifica las nueve migraciones anteriores. Consulta la definición en [DATABASE.md](DATABASE.md). Fecha límite se persiste como DATE y los instantes como `TIMESTAMPTZ(3)`.

## Límites y siguientes fases

La Fase 9.2 incorpora el catálogo y detalle autenticados con enlace externo. La verificación Chrome usada en pruebas simula el destino `jobs.example.test`; no certifica el comportamiento o disponibilidad de sitios de empleo reales. No incluye formulario interno de candidatura, currículum, seguimiento de candidatos, automatizaciones, integraciones ni recomendaciones. Los administradores deben verificar el destino antes de publicarlo; la aplicación valida formato HTTPS, pero no garantiza reputación ni contenido del sitio externo.
