# Auditoría de cookies y terceros

Inspección estática, no observación en navegador ni informe de proveedor. Base: [fuentes](LEGAL_SOURCES.md), `src/modules/auth/engine.ts`, `src/components/theme/switcher.tsx`, `src/components/media/player.tsx`.

| Tecnología | Evidencia y estado | Decisión |
|---|---|---|
| Better Auth | Cookies de sesión; HttpOnly, SameSite Lax, Secure en producción/HTTPS; sesión 8 h. Nombres y expiraciones HTTP reales por observar. | Candidata técnica necesaria para autenticación; informar y comprobar despliegue. |
| hc-appearance | Cookie propia, tema, 31536000 s, Lax; Secure en HTTPS; tema autenticado también en `User.theme`. | Candidata preferencia solicitada, analizar necesidad y plazo; no asumir que toda preferencia está exenta. |
| localStorage/sessionStorage | No se encontró uso de API de navegador en `src` mediante búsqueda estática; proveedores pueden usar almacenamiento propio. | Verificar tráfico, cookies y almacenamiento reales. |
| YouTube | `youtube-nocookie.com` en iframe; carga a petición mediante botón; con seguimiento de progreso se carga además `youtube.com/iframe_api`. | Petición al tercero después de clic; clic no acredita información y consentimiento válidos. Evaluar cookies, IP, transferencias y base antes de permitir uso real. |
| Vimeo | `player.vimeo.com`, `dnt=1` y SDK tras carga solicitada. | DNT no acredita ausencia de seguimiento ni transfiere obligaciones; verificar condiciones y red. |
| Analítica | No identificada en código buscado; no inspeccionadas dependencias ni infraestructura externa exhaustivamente. | Validar scripts y red en producción; no equiparar a la web institucional. |
| SMTP y cuestionarios | Correo en servidor; enlaces externos de cuestionarios se abren fuera. | No son cookies propias por sí mismos; proveedor/destino puede tratar datos. |

Antes de producción ejecutar inventario de red y almacenamiento en navegador limpio, antes y después de cada interacción, temas y proveedores, con fechas y entornos; analizar si procede consentimiento previo, alternativas y retirada. El botón actual advierte conexión pero carece de información jurídica completa y mecanismo demostrado de revocación. No se añadió banner ni se proclamó consentimiento.

## Actualización 12.3.2

La sección de privacidad permite cambiar el tema de la cuenta mediante el mecanismo ya existente. No se ha añadido almacenamiento de navegador, sistema general de cookies ni consentimiento para los reproductores externos. La necesidad de consentimiento previo y las alternativas para YouTube y Vimeo siguen pendientes de evaluación según su configuración y las tecnologías efectivamente utilizadas.

## Observación en Chrome · 25-12-2026 · Fase 12.3.3

Entorno aislado: Next.js de producción en loopback, PostgreSQL de prueba `127.0.0.1:55432`, cuentas y cursos ficticios. El archivo `/tmp/hechos-1233-network-final/privacy-network-observation.json` registra **nombres y atributos, no valores**, además de hosts de solicitudes observadas. Se recorrieron acceso sin sesión, login, tema, administración, formación, dos cursos y lecciones con YouTube/Vimeo bloqueados, recarga y segunda pestaña. Se observaron 25 solicitudes de recursos multimedia locales y 24 navegaciones de documento locales. En las dos lecciones bloqueadas, los scripts e imágenes registrados pertenecían a `127.0.0.1`, sin iframes ni indicaciones `preconnect`/`dns-prefetch`. Las peticiones HTTP del navegador se observaron sin interceptar ni simular esos proveedores. El cuestionario `questionnaire.example.test` se simuló expresamente y no es evidencia de un tercero real; el popup no forma parte del registro de la página principal. Chrome/Playwright no ofrece aquí una captura completa de consultas DNS, tráfico de procesos ajenos ni del comportamiento futuro de proveedores activados.

| Tecnología observada o inspeccionada | Dominio, finalidad y duración | Activación y datos potenciales | Clasificación provisional y evidencia |
| --- | --- | --- | --- |
| `__Secure-better-auth.session_token` | `127.0.0.1`; sesión de cuenta. Tras login real ficticio se observó expiración cercana a 8 horas, `Secure`, `HttpOnly`, `SameSite=Lax`. | Se creó al iniciar sesión. Identificador de sesión; no se registró su valor. | Candidata a excepción por ser estrictamente necesaria para el acceso solicitado; confirmar contexto e información. La cookie inyectada en otros recorridos aparece como sesión y no demuestra plazo. |
| `hc-appearance` | `127.0.0.1`; preferencia visual de visitante. Tras elegir oscuro se observó vencimiento a aproximadamente un año, `SameSite=Lax`, sin `Secure` en HTTP local. | Se creó al elegir tema; el valor no se guardó en la evidencia. En cuenta se usa también `User.theme`. | Preferencia solicitada; valorar caso concreto y necesidad/exención, incluidos plazo e información. En HTTPS el código añade `Secure`. |
| `localStorage`, `sessionStorage`, IndexedDB | Origen local observado; sin claves ni bases en los momentos capturados. | Inicio limpio y después de login/recorridos. | No se identificó finalidad ni duración. Esto no prueba ausencia para todos los recorridos, configuraciones o terceros. |
| YouTube | Antes del cambio el código apuntaba a `youtube-nocookie.com` y, con progreso, `youtube.com/iframe_api`. | Ahora no se crea iframe ni SDK. Si se activara podrían comunicarse IP, cabeceras e identificadores y producirse accesos al dispositivo; no se observaron datos de proveedor. | Sin solicitudes HTTP a esos hosts ni a dominios de publicidad identificados en recorridos cubiertos. Excepción/consentimiento y base de tratamientos posteriores pendientes de análisis del servicio concreto. |
| Vimeo | Antes del cambio el código apuntaba a `player.vimeo.com` y al SDK. | Ahora no se crea iframe ni carga de SDK. Datos potenciales equivalentes; no se observaron datos de proveedor. | Sin solicitudes HTTP al proveedor en recorridos cubiertos. `dnt=1` no basta para concluir ausencia de tecnologías sujetas a norma. |
| Recursos y vídeo local | Mismo origen, `/api/media/...`; contenidos y progresos. | Se solicitó vídeo local durante reproducción en la prueba. | Función formativa, sin atribuir automáticamente una exención o base RGPD general. |
| `preconnect`, `dns-prefetch`, analítica | No se observaron enlaces de esos tipos en los momentos capturados ni hosts externos en las páginas observadas. | Alcance limitado al navegador y recorridos de prueba. | No implica ausencia global de analítica o tráfico de infraestructura. |
| Cookies de terceros | Ninguna observada en el contexto cubierto. | Los proveedores de vídeo permanecieron bloqueados; no hubo prueba de su respuesta real. | Nombres, plazos y comportamiento de terceros tras activación: no verificados. |

### Fuentes y aplicabilidad

Consultadas el 25-12-2026: [LSSI art. 22.2](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758), [guía AEPD de cookies, mayo de 2024](https://www.aepd.es/guias/guia-cookies.pdf), [RGPD](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX%3A32016R0679), [EDPB, directrices 2/2023 sobre el alcance técnico del art. 5.3 de ePrivacy](https://www.edpb.europa.eu/documents/guideline/guidelines-22023-on-technical-scope-of-art-53-of-eprivacy-directive_en) y [directrices EDPB 05/2020 sobre consentimiento](https://www.edpb.europa.eu/documents/guideline/guidelines-052020-on-consent-under-regulation-2016679_en).

La aplicación de LSSI 22.2 al almacenamiento o acceso a información del terminal y sus excepciones se analiza por tecnología y finalidad. El RGPD exige analizar separadamente la base jurídica y demás obligaciones del tratamiento de datos personales posterior. La calificación concreta, posible consentimiento previo, información y transferencias requieren revisión institucional y dependen de la configuración real; no se declara cumplimiento.

## Avance 12.3.3-A

Se conserva el bloqueo de proveedores de 12.3.3 y la evidencia previa; no se han observado proveedores reales nuevos ni se ha acreditado una activación o retirada específica. Véanse [continuidad](EXTERNAL_MEDIA_CONTINUITY.md) y [aceptación](PHASE_12_3_3_ACCEPTANCE.md).
