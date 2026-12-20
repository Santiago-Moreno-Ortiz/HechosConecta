# Fase 10.2 · Matriz de aceptación

| # | Criterio | Estado | Evidencia |
|---:| --- | --- | --- |
| 1 | Consultas reales de usuarios, formación, multimedia y empleo | Verificado | Grupo H de integración crea fixtures en PostgreSQL aislado y coteja filas y CSV de los cuatro dominios. |
| 2 | Filtros coinciden entre vista y CSV | Verificado | Usuarios: búsqueda/estado/rol, formación: título/estado, multimedia: nombre/tipo/estado y empleo: consulta/estado/vigencia. |
| 3 | Paginación desde el servidor | Verificado | 27 filas ficticias, 25 en primera página y dos en la segunda; CSV con el mismo filtro incluye la fila 27. |
| 4 | Columnas limitadas y semántica de formación | Verificado | Campos declarados por informe; participantes distintos y lecciones completadas se agregan desde progreso. No se incluye aprobación externa. |
| 5 | Protección de campos sensibles | Verificado | CSV de usuarios no contiene `temporaryUntil` ni token; la selección evita Account, Session, credenciales e IDs de almacenamiento. |
| 6 | CSV con formato compatible con Excel | Verificado | UTF-8 BOM comprobado sobre bytes, punto y coma, encabezados, comillas dobles y CRLF; Chrome guarda el adjunto real. |
| 7 | Apertura en Microsoft Excel instalado | Pendiente | No se ejecutó Microsoft Excel; el formato y bytes se validaron automáticamente y la limitación queda documentada. |
| 8 | Escape de comillas, saltos, separadores y protección de fórmulas | Verificado | Casos unitarios y una celda de usuario con fórmula, separador, comillas y salto exportada con apóstrofo preventivo. |
| 9 | Fechas y cifras | Verificado | Fechas instantáneas en ISO UTC, fechas civiles YYYY-MM-DD y bytes numéricos verificados en CSV. |
| 10 | Autenticación y rechazo de participantes | Verificado | HTTP anónimo 401 y sesión participante 403 en ruta de descarga; la página usa `pageUser("admin")`. |
| 11 | Parámetros inválidos | Verificado | Rol desconocido y rango de fecha invertido responden 400. |
| 12 | Exportación vacía | Verificado | CSV autorizado con solo encabezados y terminación CRLF. |
| 13 | Límites de registros y bytes | Verificado | Unidad prueba 5000/5001 registros y rechazo de salida superior a 20 MiB; descarga limita exportación a 12 por minuto por administrador. |
| 14 | Auditoría de exportación sin contenido | Verificado | Se registran seis exports ficticios con tipo, cantidad y filtros no textuales; metadata sin email ni términos. |
| 15 | Descarga adjunta real | Verificado | Chrome recibe `informe-usuarios.csv`; comprueba nombre, bytes UTF-8 BOM y contenido filtrado. |
| 16 | Temas y tamaños responsive | Verificado | Chrome a 375 y 1440 px en claro y oscuro; no se desborda la página. |
| 17 | Accesibilidad automatizada | Verificado | Cuatro auditorías axe WCAG A/AA del informe de usuarios sin incidencias; no acredita conformidad WCAG global. |
| 18 | Sin nueva migración ni alteración de datos publicados | Verificado | Diez migraciones aplicadas únicamente en DB aislada; no se añadió migración y la base habitual quedó sin cambios. |
| 19 | Regresión administrativa y compilación | Verificado | Suites completas en ejecución final, Prisma, TypeScript, ESLint, Webpack y `git diff --check`. |
| 20 | BI externo e informes avanzados | Fuera de alcance | No se añadieron herramientas externas ni dashboards. |

## Ejecución

Las pruebas de navegador usan cuentas y datos ficticios en PostgreSQL aislado; no alteran los datos de desarrollo habituales.

- 94 pruebas unitarias aprobadas.
- 70 pruebas de integración completas aprobadas; nueve casos de navegador se omitieron en la suite general y se ejecutan por grupos aislados.
- 2 pruebas del grupo H aprobadas con Chrome y PostgreSQL aislado; incluye descarga real del archivo CSV.
- Grupo I de cierre: Chrome comprobó el mensaje de error con una dependencia de consulta temporalmente indisponible en PostgreSQL aislado. Al restaurarla, una recarga recuperó el panel; no aparecieron códigos, SQL ni credenciales en pantalla. El botón de reintento se vio, pero la recuperación registrada se hizo con recarga.
- Evidencia temporal de Chrome y descarga: `/tmp/hechos-reports-shots-AybXjf/` (cuatro capturas y `informe-usuarios.csv`).
- 7 pruebas de persistencia tras reinicio aprobadas.
- La suite completa de cierre volvió a aplicar las diez migraciones en DB efímera y pasó 70 integraciones; la prueba visual del grupo I pasó por separado.
- 4 auditorías axe de Informes, claro/oscuro y móvil/escritorio, sin incidencias.
- Diez migraciones anteriores aplicadas en la base aislada; Prisma informa cero pendientes en la base habitual. No se añadió migración.
- Prisma, TypeScript, ESLint, build Webpack y `git diff --check` correctos.

Limitaciones: no se abrió el archivo en Microsoft Excel instalado. El formato se comprobó por bytes y contrato CSV. axe no sustituye la revisión manual de WCAG ni tecnologías de asistencia.
