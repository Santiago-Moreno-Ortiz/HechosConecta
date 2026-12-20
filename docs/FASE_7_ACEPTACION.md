# Criterios de aceptación de la Fase 7

Criterios proporcionados por el propietario para la revisión final. La evidencia se refiere a las pruebas realmente ejecutadas y a sus límites; una suite general no basta por sí sola para aprobar un criterio.

1. Creación de categorías.
2. Rechazo de categorías duplicadas.
3. Creación de cursos en borrador.
4. Edición de cursos.
5. Validación de datos.
6. Asociación de vídeos locales.
7. Asociación de vídeos externos.
8. Asociación de portadas.
9. Asociación de documentos.
10. Creación de varias lecciones.
11. Ordenación consistente.
12. Rechazo de recursos incompatibles.
13. Rechazo de publicación incompleta.
14. Publicación correcta.
15. Visualización de cursos publicados.
16. Exclusión de borradores del catálogo.
17. Exclusión de archivados.
18. Búsqueda.
19. Filtros.
20. Paginación.
21. Detalle del curso.
22. Navegación entre lecciones.
23. Reproducción autorizada como participante.
24. Reproducción HTTP Range desde el portal formativo.
25. Acceso autorizado a subtítulos.
26. Acceso autorizado a documentos.
27. Bloqueo de acceso directo a otros recursos.
28. Bloqueo de recursos de cursos no publicados.
29. Bloqueo de usuarios sin sesión.
30. Bloqueo de cuentas desactivadas.
31. Bloqueo de modificaciones administrativas desde cuentas normales.
32. Archivado de cursos.
33. Protección de recursos referenciados.
34. Concurrencia entre archivado y publicación.
35. Auditoría.
36. Persistencia después de reiniciar.
37. Identidad visual monocromática.
38. Favicon.
39. Funcionamiento de los temas.
40. Conservación de personalizaciones existentes.
41. Funcionamiento de la gestión de usuarios.
42. Copia exclusiva de contraseñas temporales.
43. Funcionamiento de la biblioteca multimedia.
44. Conservación del historial institucional.
45. Funcionamiento de `/api/health` y `/api/ready`.

## Evidencias de la revisión

Abreviaturas: **M1** y **M2** son los casos «gestiona categorías, orden y estados» y «comprueba validación, edición, categoría y publicación» de `tests/media.integration.test.ts`; **S** es «aplica autorización contextual en GET, HEAD y Range»; **C** es «busca, filtra, ordena y pagina»; **R** es «serializa el archivado multimedia y la publicación»; **B** es `scripts/test-training-browser.mjs` y su caso de integración; **I** es `tests/institution.integration.test.ts`; **U** es el recorrido en `scripts/test-users-browser.mjs`; **P** es `tests/media-restart.integration.test.ts`.

| Nº | Resultado | Evidencia específica |
|---:|---|---|
| 1 | Cumplido | M1 crea categoría. |
| 2 | Cumplido | M1 comprueba 409 por duplicado. |
| 3 | Cumplido | M2 comprueba estado DRAFT en base aislada. |
| 4 | Cumplido | M2 edita un curso. |
| 5 | Cumplido | M2 comprueba título vacío y categoría inactiva. |
| 6 | Cumplido | S asocia el MP4 local validado. |
| 7 | Cumplido | M1 y M2 asocian un vídeo externo normalizado. |
| 8 | Cumplido | S asocia portada y comprueba entrega. |
| 9 | Cumplido | S asocia PDF y comprueba entrega. |
| 10 | Cumplido | M1 crea dos lecciones. |
| 11 | Cumplido | M1 mueve una lección y consulta el orden persistido. |
| 12 | Cumplido | M2 rechaza PDF como vídeo, vídeo como documento y PDF como portada. |
| 13 | Cumplido | M1 y M2 rechazan curso sin lecciones y lección sin vídeo ni PDF. |
| 14 | Cumplido | S publica y verifica acceso a recursos. |
| 15 | Cumplido | C y B consultan cursos publicados. |
| 16 | Cumplido | C excluye el borrador del catálogo y verifica que su detalle no está disponible. |
| 17 | Cumplido | C excluye el curso archivado del resultado. |
| 18 | Cumplido | C busca coincidencias y ausencia de resultados. |
| 19 | Cumplido | C filtra por categoría. |
| 20 | Cumplido | C comprueba dos páginas, nueve elementos y orden por título. |
| 21 | Cumplido | B abre el detalle publicado. |
| 22 | Cumplido | B navega a la lección siguiente y vuelve. |
| 23 | Cumplido | B reproduce el vídeo local con sesión de participante. |
| 24 | Cumplido | S verifica 206 y contenido de bytes para participante; B reproduce en el portal. |
| 25 | Cumplido | S verifica GET, HEAD y Range del subtítulo asociado. |
| 26 | Cumplido | S verifica GET, HEAD y Range del PDF asociado. |
| 27 | Cumplido | S rechaza un subtítulo sin relación. |
| 28 | Cumplido | S comprueba GET, HEAD y Range tras volver a borrador y archivar. |
| 29 | Cumplido | S verifica 401 sin sesión para todos los tipos. |
| 30 | Cumplido | S desactiva una cuenta ficticia y verifica 403; también verifica contraseña temporal. |
| 31 | Cumplido | M1 rechaza escritura de participante y M2 protege vista previa. |
| 32 | Cumplido | M1 y S archivan cursos. |
| 33 | Cumplido | «autoriza recursos solo en cursos publicados y protege sus referencias» verifica 409 al archivar PDF asociado. |
| 34 | Cumplido | R lanza publicación y archivado simultáneos y verifica 200/409 y recurso READY. |
| 35 | Cumplido | M1 comprueba eventos `training.*` con el actor administrativo. |
| 36 | Cumplido | P consulta el curso, su lección y vídeo tras reiniciar servidor y repetir seed en base aislada. |
| 37 | Cumplido | U comprueba máscara y colores de símbolo y texto en ambos temas. |
| 38 | Cumplido | U compara píxeles y transparencia del favicon en ambos esquemas. |
| 39 | Cumplido | U y B recorren claro y oscuro; B ejecuta axe. |
| 40 | Cumplido | I prueba publicación, restauración y prioridad de recursos personalizados. |
| 41 | Cumplido | `tests/identity.test.ts`, casos de gestión, prueba altas, edición, ciclo de vida y CSV. |
| 42 | Cumplido | U compara el portapapeles con la contraseña exacta y prueba denegación. |
| 43 | Cumplido | `tests/media.integration.test.ts` prueba carga, biblioteca, metadatos y reproducción. |
| 44 | Cumplido | I verifica versiones y restauración; P verifica historial tras reiniciar. |
| 45 | Cumplido | `tests/media.integration.test.ts`, caso de transferencias, consulta ambas sondas. |

La conservación de los semicírculos se comprueba en U, que verifica los seis elementos en el acceso de escritorio. Las comprobaciones usan cuentas y archivos ficticios en bases y almacenamiento aislados; no sustituyen una evaluación completa con lectores de pantalla ni la aprobación institucional de proveedores externos.

## Alcance funcional facilitado

La aceptación comprende administración en `/admin/formacion`; altas, edición y archivado de categorías y cursos; título, resúmenes, descripción, categoría, portada y objetivos; estados DRAFT, PUBLISHED y ARCHIVED; múltiples lecciones ordenadas con vídeos locales o externos, portadas, subtítulos y PDF; vista previa protegida y publicación explícita de cursos completos. El portal `/formacion` debe ofrecer búsqueda, filtros, orden y paginación en servidor, detalle, navegación y el reproductor existente. Debe garantizar autorización contextual y protección de recursos, auditoría y persistencia, y conservar identidad monocromática, favicon, personalizaciones institucionales y semicírculos del acceso.
