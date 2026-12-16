# Tasks: p04-conclusiones-medicas-informes-exportacion

## Conclusión médica

- [x] 1.1 Completar contrato `resultado_corregido` en API, tipo generado, formulario, confirmación, lectura y envío.
- [x] 1.2 Corregir selección sin valor inicial, validación 10–2000, limpieza al cambiar categoría/inferencia, borrador y aviso de cierre.
- [x] 1.3 Propagar paciente, caso, ecografía y análisis exactos al diálogo; UUID solo en detalles técnicos; lectura separada de escritura.
- [x] 1.4 Diferenciar 422, 409 consentimiento/existente, 401/403/404, respuesta perdida y conflicto concurrente sin reenvío doble.
- [x] 1.5 Persistir rol efectivo con migración aditiva 0034 y conservar nulo histórico como desconocido; auditar sin nota clínica.

## Informes PDF y verificación

- [x] 2.1 Corregir imágenes 1:4, 4:1, corruptas/faltantes sin LayoutError ni recorte; tablas escapadas, cabecera repetida y notas largas.
- [x] 2.2 Rediseñar individual y consolidado con cierre clínico autorizado, pendiente explícito, sin aviso de ausencia fuera de contexto y sin PageBreak forzado.
- [x] 2.3 Separar identificador de contenido y huella de archivo, verificación exacta/por identificador, compatibilidad histórica y eventos sin PII.
- [x] 2.4 Aplicar `reporte.generar`, aislamiento institucional, `no-store`, nombres seguros, fechas con zona explícita y TI-RADS P03-B19.
- [x] 2.5 Generar PDFs sintéticos reales y renderizar todas sus páginas para inspección visual y de texto.
- [x] 2.6 Incorporar correcciones de revisión independiente: escapar encabezados dinámicos del consolidado y distinguir por identificador de contenido el nombre del PDF individual.

## Descarga, exportación y evidencia

- [x] 3.1 Añadir descarga individual/consolidada accesible, estado ligado a selección, validación PDF no vacío, errores contextuales y revisión pendiente.
- [x] 3.2 Conservar exportación secundaria con alcance exacto, confirmación, JSON/CSV, neutralización de fórmulas y contrato compatible; documentar política de permisos.
- [x] 3.3 Probar contrato, concurrencia, permisos, PDFs, exports, accesibilidad y regresiones; capturas E2E Vite/MSW/Playwright en claro/oscuro y tres viewports.
- [x] 3.4 Ejecutar revisión independiente, OpenSpec strict, matrices con evidencia, ZIP y transferencia SSH con SHA-256 sin despliegue.
- [x] 3.5 Incluir `resultado_corregido` y `revisada` en CSV (y JSON), con pruebas de neutralización y contrato compatible.
