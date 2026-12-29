# Flujo de revisión y publicación

1. ADMIN crea un documento con texto, fuentes y observaciones; todas las plantillas son borradores sin aprobar.
2. Cada edición genera una versión nueva, con número secuencial y autor. La versión previa conserva su contenido.
3. El administrador envía la última versión a revisión. Desde revisión puede devolverla a un nuevo borrador o archivar la versión; se registra el usuario y la fecha de devolución.
4. Aprobación y publicación se rechazan en el servidor, incluso si se invoca la API manualmente. El rol ADMIN técnico no acredita facultad institucional; no existe un rol o evidencia configurada que habilite ambas acciones.

Hay campos de aprobación y publicación reservados en el esquema, pero no existe procedimiento operativo para aprobar ni publicar. Antes de habilitarlo la entidad debe designar autorizadores, acreditar su mandato, definir revisión y separación de funciones, verificar texto y datos, y aprobar un mecanismo técnico verificable. No hay URLs públicas activas ni textos publicados. No se inició la fase siguiente.

La Fase 12.3.1-A ha iniciado reglas preliminares de autorización, todavía sin conexión al flujo. No se han habilitado aprobaciones ni publicaciones. Véase [autorización institucional](INSTITUTIONAL_AUTHORIZATION.md).

## Implementación 12.3.1-B

Las instrucciones anteriores describen el estado previo. Ahora el flujo previsto exige una designación activa y facultades separadas: preparación (`PREPARE`), solicitud (`REQUEST_REVIEW`), revisión (`REVIEW`), aprobación (`APPROVE`), autorización de publicación (`AUTHORIZE_PUBLICATION`) y publicación o retirada (`PUBLISH`). Revisión, aprobación, autorización y publicación se registran como actos inmutables de la versión exacta. El documento se bloquea para serializar transiciones y se verifica la versión observada. Una edición posterior crea otro borrador y requiere repetir la cadena. La retirada conserva la versión y sus evidencias; debe retirarse la publicación previa antes de sustituirla.

Una revocación o vencimiento impide decisiones nuevas, pero no retira automáticamente publicaciones anteriores válidas. Una retirada requiere una actuación explícita por persona con facultad de publicación. El criterio de separación de personas entre aprobación y publicación está pendiente de decisión institucional. Las designaciones reales permanecen pendientes de comprobación externa y provisión supervisada; véase [autorización institucional](INSTITUTIONAL_AUTHORIZATION.md).
