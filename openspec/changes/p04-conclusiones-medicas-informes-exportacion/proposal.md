# Proposal: p04-conclusiones-medicas-informes-exportacion

## Why

La conclusión médica no podía corregir la clasificación desde la interfaz: el contrato
`DecisionIn` exigía `resultado_corregido` para `corrige`, pero el formulario, el envío y el
tipo de respuesta no lo contemplaban. Además, la confirmación perdía paciente, caso, ecografía
y análisis; el PDF individual fallaba con imágenes verticales 1:4, dejaba cabeceras aisladas,
no escapaba textos dinámicos y usaba avisos de ausencia de nódulos fuera de contexto; el
consolidado forzaba páginas casi vacías y no incluía conclusiones; la exportación CSV permitía
inyección de fórmulas y el propósito OpenSpec no describía su alcance real. El acceso al informe
consolidado no estaba disponible en la vista clínica de resultados.

## What Changes

- Completar el contrato de conclusión en frontend y backend: selección sin valor inicial,
  corrección obligatoria distinta del original, confirmación con original y corregido,
  conservación de borrador, validación 10–2000, errores diferenciados 409/422/401/403/404,
  reconciliación de respuesta perdida, limpieza al cambiar de inferencia, contexto clínico
  exacto y lectura independiente de escritura. Persistir el rol efectivo con migración aditiva
  y no inventar rol en conclusiones históricas.
- Rediseñar los informes PDF individual y consolidado con ReportLab: imágenes proporcionales
  sin recorte y fallo declarado, tablas escapadas con cabecera repetida, conclusiones
  autorizadas, fechas con zona explícita, identificador de contenido separado de la huella
  SHA-256 del archivo, verificación auditada, compatibilidad histórica, cabeceras privadas
  y nombres de archivo seguros.
- Incorporar en Resultados del caso la descarga individual y consolidada con permisos,
  estados de error contextuales, reintento selectivo, validación de PDF no vacío, ayuda de
  revisión pendiente, sin anunciar guardado del sistema operativo. Mantener la exportación
  del paciente en acciones secundarias con alcance exacto y confirmación autorizada.
- Neutralizar fórmulas en campos textuales del CSV sin alterar JSON ni números negativos;
  exportar también `resultado_corregido` y `revisada` en CSV y JSON; documentar la política de
  permisos de identidad/exportación y el estado de revisión en exportación.
- Mantener TI-RADS P03-B19 bloqueado, sin activar la propuesta v2 ni recalcular históricos.

## Capabilities

### Modified Capabilities

- `decisiones-medicas`: contrato de corrección, contexto, errores, rol efectivo y lectura.
- `reporte-consolidado`: propósito clínico real, informe individual, integridad y PDF.
- `exportacion-paciente`: alcance exacto, neutralización CSV, contrato compatible y permisos.

## Impact

Backend FastAPI/ReportLab/SQLAlchemy y migración aditiva `0034`; contrato OpenAPI y tipos
generados; frontend médico de conclusiones, resultados, descargas y exportación; pruebas
focalizadas y E2E de aceptación. No se modifica la inferencia, sus pesos, imágenes originales,
criterios clínicos ni datos históricos. No se despliega producción.
