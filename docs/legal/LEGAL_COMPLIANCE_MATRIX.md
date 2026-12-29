# Matriz legal preliminar

No constituye dictamen ni declaración de cumplimiento. Fuentes completas: [LEGAL_SOURCES](LEGAL_SOURCES.md). Evidencia de implementación: rutas y archivos indicados; la documentación histórica no prueba producción.

| Norma / artículos | Supuesto y riesgo | Medida y evidencia / pendiente |
|---|---|---|
| RGPD 5, 6, 9, 13–14 | Cuentas y actividad personal; contenido educativo puede revelar vulnerabilidad o salud | Inventario y bases candidatas; aviso específico y análisis de art. 9 pendientes. `prisma/schema.prisma`. |
| RGPD 12–22 | Derechos y plazo; solicitudes sin circuito implementado | Flujo en [arquitectura](LEGAL_ARCHITECTURE.md); responsable y canal por designar. |
| RGPD 25, 32 | Pérdida, acceso indebido, sesiones | `src/modules/auth/access.ts`, medios privados y pruebas históricas; MFA, despliegue TLS y restauración pendientes. |
| RGPD 28, 30, 44–49 | Encargados, registro y transferencia internacional | Inventario propuesto; contrato, subencargados y acceso remoto por validar. |
| RGPD 33–34 | Brechas notificables según riesgo, autoridad hasta 72 h cuando corresponda | Procedimiento y responsables pendientes; no hay módulo de incidentes identificado. |
| RGPD 35–37; LOPDGDD 34 | EIPD si alto riesgo probable; DPD según entidad y actividades | Evaluación preliminar en riesgos; falta información para decisión. |
| LSSI anexo, 10 y 22.2 | Aplicación general depende de actividad económica; almacenamiento en terminal debe analizarse en su contexto | Cookies y terceros en auditoría; no presumir exención por gratuidad ni consentimiento por simple clic. |
| RDL 1/1996, 17 y ss. | Vídeos, textos, imágenes y reproducción/comunicación | Acreditar licencias y límites aplicables por recurso; gratuitas no implica licencia. |
| LO 1/2002, 14, 32–35 | Obligaciones de asociación y, si procede, utilidad pública | Contabilidad, actas y régimen institucional: validar fuera del aplicativo; no activar funciones de socios. |
| RD 1112/2018 art. 2; RD 193/2023; Ley 11/2023 art. 2 | Aplicación depende de sujeto, financiación, servicio y posibles excepciones | Accesibilidad práctica y revisión manual; verificar financiación pública, contrato y naturaleza del servicio. |
| Ley 2/2023 arts. 5, 10 | Canal institucional depende de tamaño y supuestos; web menciona canal | Asociación debe analizar plantilla, sector y obligaciones; no incorporar denuncias al portal de formación. |

ENS, NIS2 y otras obligaciones de seguridad no se presumen: revisar sujeto obligado, servicios, contratos y normativa de transposición vigente con asesoría. El deber de seguridad RGPD sí exige medidas apropiadas al riesgo.

## Evidencia adicional 12.2

El centro administrativo prepara versiones y registra eventos mínimos. No proporciona por sí solo información pública, aprobación institucional ni atención de derechos, y no modifica las conclusiones legales o las obligaciones pendientes de la matriz. Las bases y plazos de la información a participantes siguen sujetos a revisión.
