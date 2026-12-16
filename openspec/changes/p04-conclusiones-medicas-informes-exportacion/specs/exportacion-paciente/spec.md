# exportacion-paciente Delta

## ADDED Requirements

### Requirement: Alcance exacto y confirmación de exportación

La interfaz de exportación SHALL describir el alcance exacto: datos de identificación y resumen de
casos y análisis, sin ecografías ni documentos adjuntos; SHALL explicar formatos JSON/CSV y datos
sensibles. Antes de descargar SHALL confirmar el paciente visible y el formato, conservando la
acción secundaria y el permiso vigente `paciente.leer` sin ampliar accesos.

#### Scenario: Confirmación de alcance

- **WHEN** un usuario autorizado abre la exportación del paciente
- **THEN** ve el alcance exacto, el código del paciente y la advertencia de datos sensibles antes de confirmar

### Requirement: CSV seguro y contrato compatible

El CSV SHALL usar UTF-8 con BOM, separador coma, comillas estándar y neutralizar fórmulas en campos
textuales no confiables sin corromper números negativos válidos; JSON SHALL conservar los valores
exactos. JSON incluirá `revisada` y `resultado_corregido`; CSV añadirá las columnas equivalentes
`resultado_corregido` y `revisada` (`true`/`false`), manteniendo las columnas previas al final para
compatibilidad de lectura. La auditoría registrará formato y conteo real sin contenido exportado.

#### Scenario: Fórmula en texto

- **WHEN** el nombre de un modelo comienza con `=` en un CSV exportado
- **THEN** la celda textual se neutraliza con prefijo seguro y el JSON mantiene el valor original

#### Scenario: Contrato compatible en JSON

- **WHEN** una inferencia tiene una decisión clínica registrada
- **THEN** JSON incluye estado de revisión y resultado corregido sin observaciones clínicas, y CSV conserva esos valores en sus columnas finales
