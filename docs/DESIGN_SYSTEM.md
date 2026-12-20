# Sistema de diseño y experiencia de usuario

## Dirección visual

### Entrega A · Superficies de acceso

Las pantallas de acceso usan tokens estructurales `--access-*` para cabecera oscura, paneles, contornos, curvas, luz decorativa y sombra. Los modos claro y oscuro comparten la misma estructura. Las acciones se derivan de la paleta institucional publicada; el logotipo y las imágenes personalizadas conservan su prioridad. La decoración no recibe interacción. Cuando existe fondo institucional para el login se conserva su tratamiento y contraste anterior. Estos tokens están limitados al acceso: la extensión visual al resto de módulos corresponde a entregas posteriores.

La validación de esta entrega incluyó 95 unitarias, TypeScript, ESLint y build Webpack; Chrome recorrió ocho páginas en seis anchuras y dos temas con 39 auditorías axe sin incidencias, y el editor institucional aislado completó siete auditorías axe y su flujo de publicación y restauración. Las comprobaciones automatizadas no sustituyen una revisión manual integral de accesibilidad.

### Navegación y superficies compartidas

La barra, la navegación y los accesos rápidos emplean elevación y reflejos estructurales `--workspace-*`, conservando los colores y el contraste derivados de la marca publicada. Los iconos del panel utilizan `--action` para adaptarse al tema. Chrome comprobó el panel y el portal de formación en claro y oscuro, con datos aislados; el primer intento de apertura de un cuestionario simulado agotó el tiempo de espera y el recorrido completo pasó al repetirlo. Axe no sustituye la evaluación manual de accesibilidad.

Hechos Conecta presenta el isotipo de la Asociación Hechos de Burgos junto al nombre publicado. La identidad usa tipografía de sistema seminegrita. Los títulos editoriales conservan Georgia y la interfaz usa la familia de sistema para textos, formularios y tablas. La composición de acceso combina la marca y el formulario con una superficie editorial de arcos decorativos en CSS. En móvil, el formulario se sitúa antes de la bienvenida. Los iconos de controles con etiqueta son decorativos para el lector de pantalla.

| Rol de marca | Color |
| --- | --- |
| Principal, extraído del isotipo | `#69B2E6` |
| Enlaces y texto de acción en claro | `#17628F` |
| Marino / fondo oscuro | `#142B40` |
| Acento suave | `#EAF5FC` |
| Fondo claro | `#F7FAFC` |
| Superficie oscura | `#213D54` |

El RGB dominante extraído del PNG oficial es `(105, 178, 230)`, `#69B2E6`. El color principal sobre blanco no alcanza contraste AA para texto normal; se reserva para superficies y acentos con texto marino. Enlaces y acciones claras usan el derivado oscuro `#17628F`. En oscuro, las acciones usan un celeste derivado y texto marino. Error, éxito y advertencia conservan tokens semánticos separados de la marca.

## Tokens y componentes

Define los cambios visuales globales en [tokens.css](../src/app/tokens.css). Los componentes consumen roles semánticos. El puente `@theme inline` de Tailwind 4 permite exponer esos roles a las utilidades. [Documentación de Tailwind 4](https://tailwindcss.com/docs/theme)

| Función | Tokens |
| --- | --- |
| Superficies | `--bg`, `--surface`, `--inset`, `--hero`, `--overlay` |
| Texto y límites | `--text`, `--muted`, `--border`, `--control-border`, `--on-hero`, `--identity-ink` |
| Acciones y estados | `--action`, `--on-action`, `--action-hover`, `--hover`, `--success`, `--warning`, `--error`, `--error-surface` |
| Tipografía | `--font`, `--display`, `--sm`, `--body`, `--headline` |
| Ritmo y forma | `--space-1` a `--space-6` (4, 8, 12, 16, 24 y 32 px con tamaño base de 16 px), `--pad`, `--target`, `--radius`, `--radius-panel` |
| Elevación y foco | `--shadow`, `--shadow-float`, `--focus`, `--focus-width`, `--speed` |

- [Componentes compartidos](../src/components/ui/elements.tsx) ofrece Button, PageHeader, Avatar, Badge, StatCard, LoadingState con esqueleto, EmptyState y ErrorState. Los campos, etiquetas, filtros, casillas y tablas conservan sus elementos nativos. Los mensajes de estado y error usan regiones vivas.
- [Diálogos](../src/components/ui/dialog.tsx) usa `showModal()`, nombra el contenido, mueve el foco al encabezado al cambiar de paso y lo devuelve al control de origen al cerrar. La baja usa un diálogo de alerta con una descripción. El menú móvil también usa un diálogo nativo. [Contrato de dialog](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog)
- [Formulario de acceso](../src/components/auth-form.tsx) comparte los campos de contraseña, la visualización temporal, los estados de envío y las alertas. La validación de negocio reside en el servidor.
- [Layouts](../src/components/layouts/workspace.tsx) concentra barra, rutas vigentes, menú de cuenta y cierre de sesión. Administración incluye sidebar desde 801 px, modo contraído, ruta de navegación y menú lateral móvil. El menú de participantes enlaza Inicio, Formación, Empleo e Historial. El [layout de acceso](../src/components/identity-shell.tsx) se comparte entre las cuatro pantallas públicas y de cambio de contraseña.
- [Gestión de usuarios](../src/app/admin/usuarios/users-panel.tsx) mantiene filtros, paginación, detalle, operaciones y CSV. Las tablas anchas se desplazan en regiones con nombre y foco. Las contraseñas temporales solo aparecen en su diálogo y se descartan al cerrar.
- [Tema](../src/components/theme/switcher.tsx) comparte un botón con menú accesible y una notificación de fallo. Lucide React 1.93.0 aporta iconos. La suite usa Playwright Core 1.66.0 y axe-core 4.14.1. Las primitivas HTML cubren los patrones actuales. shadcn/ui y Radix se evaluaron para la composición. Sonner se evaluó para notificaciones. [Lucide React](https://lucide.dev/guide/react/) · [shadcn/ui con Tailwind 4](https://ui.shadcn.com/docs/tailwind-v4) · [Radix Dialog](https://www.radix-ui.com/primitives/docs/components/dialog) · [Sonner](https://sonner.emilkowal.ski/)

## Temas y persistencia

El servidor escribe `data-theme` en el HTML inicial a partir de `User.theme` para cuentas activas con contraseña personal. Para visitantes y sesiones restringidas al cambio de contraseña usa `hc-appearance`, una cookie local con vigencia de un año que contiene solo `light`, `dark` o `system`. La preferencia de cuenta prevalece tras iniciar sesión. Al cerrar sesión vuelve a aplicarse la cookie local. Los valores desconocidos se resuelven como `system`.

CSS elige los colores mediante `color-scheme` y `light-dark()`. Sistema sigue el ajuste del dispositivo y responde a sus cambios en tiempo real. El valor inicial llega en el HTML y coincide con el estado inicial de React. Se evaluó next-themes, cuyo almacenamiento y script harían falta si la preferencia se resolviera solo en el cliente. [Referencia de light-dark()](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/light-dark) · [next-themes](https://github.com/pacocoursey/next-themes/tree/v0.4.6)

`POST /api/preferences/theme` recibe un objeto JSON con `theme`, verifica origen y sesión en el servidor, actualiza únicamente al titular de la sesión y responde con `Cache-Control: no-store`. El selector mantiene el tema anterior si falla una escritura.

## Menú de tema y copia de contraseñas

El selector anterior era un `select` nativo con fondo transparente. En Chrome sobre Fedora se comprobó que las opciones heredaban texto claro y seguían teniendo fondo transparente en modo oscuro. El fondo del desplegable nativo puede depender del navegador y del sistema. El menú actual aplica colores de superficie y texto a cada opción con `--surface`, `--text`, `--inset` y `--action`. Los iconos identifican los modos y una marca visible acompaña a la opción con `aria-checked`. [Estilos de las opciones nativas](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/option)

El botón anuncia el tema vigente y el estado abierto o cerrado mediante `aria-expanded`. Abre por clic, toque, Intro, Espacio o flecha. Las flechas, Inicio, Fin y la inicial de cada opción mueven el foco dentro del menú. Elegir un tema o pulsar Escape devuelve el foco al botón. Tab sale del menú y un toque o clic fuera lo cierra. [Patrón accesible de menú](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/)

El alta individual, la renovación, la reactivación y los cambios de correo que emiten una contraseña temporal comparten [TemporaryCredentials](../src/app/admin/usuarios/temporary-credentials.tsx). El correo se muestra en el diálogo. **Copiar contraseña** envía únicamente el valor exacto al portapapeles. El diálogo anuncia «Contraseña copiada» después de que el navegador confirme la escritura y ofrece selección manual si esta falla. Al cerrar el diálogo se descarta la contraseña del estado de la interfaz. [API del portapapeles](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText)

## Responsive y accesibilidad

La zona principal tiene un enlace de salto desde el primer tabulador. Los títulos, estados de cuenta, regiones y controles tienen nombres semánticos. El foco es visible y las transiciones respetan el movimiento reducido. Los controles principales tienen una altura mínima de 44 px. A 650 px o menos el formulario de acceso aparece encima de la información institucional. Las tablas mantienen sus encabezados y su desplazamiento local.

Ejecuta `HECHOS_VISUAL_TEST=1 npm run test:integration` tras compilar y arrancar PostgreSQL y Mailpit. Requiere Google Chrome. El recorrido verifica las anchuras 320, 375, 768, 1024, 1440 y 1920 en ambos temas, ejecuta axe en móvil y escritorio y guarda capturas ficticias en [docs/screenshots](screenshots). Las capturas `selector-tema-*` muestran el menú abierto en claro y oscuro a 375 y 1440 px. `HECHOS_SCREENSHOTS_DIR` permite elegir otro destino. El árbol de accesibilidad de Chrome, la navegación por teclado y axe aportan comprobaciones parciales de WCAG 2.2 AA. Los resultados ejecutados figuran en el [registro de desarrollo](DEVELOPMENT_STATUS.md). [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Pruebas de accesibilidad con Playwright](https://playwright.dev/docs/accessibility-testing)


## Integración institucional

`SiteSettings` aporta la identidad publicada a la portada, layouts, metadatos, favicon y pie de página. El contrato define campos para los futuros portales. El editor usa los mismos tokens y una vista previa aislada con tamaño y modo de color seleccionables. Los roles semánticos de foco, error y estado permanecen definidos en el CSS. [Personalización institucional](INSTITUTIONAL_CUSTOMIZATION.md)

La [identidad reutilizable](../src/components/institutional-identity.tsx) coloca el símbolo encima del nombre en portada, pantallas de acceso, encabezado amplio del participante y sidebar. Las barras estrechas usan una composición horizontal y el sidebar contraído muestra el símbolo con el nombre accesible. El nombre sigue siendo texto de `SiteSettings`.

En tema claro se usa el [PNG oficial](../public/identidad/isotipo-hechos.png), preservado con sus dimensiones de 192 × 192 px y transparencia. En tema oscuro se usa [un PNG derivado](../public/identidad/isotipo-hechos-oscuro.png), con la misma geometría, disco azul oscuro y llama blanca; el original no se modifica. El [favicon SVG](../public/identidad/favicon-hechos.svg) se conserva por separado para el icono de pestaña y mantiene su adaptación a la preferencia de color del navegador. [Recurso original de la Asociación Hechos](https://hechos.eu/wp-content/uploads/2023/03/cropped-isotipo_hechos-192x192.png)

El logotipo y el favicon publicados desde **Personalización** tienen prioridad en sus respectivos campos. Los archivos personalizados conservan sus colores. Quitar una personalización y publicar vuelve a mostrar el recurso predeterminado de ese campo.

La paleta predeterminada usa el azul `#69B2E6` del isotipo; enlaces y texto de acción claros usan el derivado `#17628F`. Personalización aplica la paleta al borrador y conserva vista previa, publicación, restauración e historial. Una personalización publicada previa se conserva hasta que una persona administradora publique explícitamente otra. Los estados semánticos de error, éxito y advertencia no se sustituyen por colores de marca. Chrome verificó ambos isotipos en los dos temas; los logos personalizados se probaron como prioritarios en la personalización aislada.
