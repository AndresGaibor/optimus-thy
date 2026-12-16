# reporte-consolidado Delta

## ADDED Requirements

### Requirement: Informe individual clínico con contexto e integridad

La API SHALL generar el PDF individual de una inferencia del caso exacto con permiso
`reporte.generar`, aislamiento institucional, `Cache-Control: no-store` y nombre seguro; el nombre
incluirá el identificador de contenido para no sobrescribir versiones distintas. El PDF
SHALL identificar códigos clínicos, ecografía, análisis, fechas con zona explícita, modelo, estado
de revisión y aviso de IA, con conclusión autorizada separada y detalles técnicos.

#### Scenario: Imagen vertical 1:4

- **WHEN** se genera el informe con una imagen original de proporción 1:4
- **THEN** el PDF se construye sin error y conserva la proporción sin recorte ni contenido fuera de página

#### Scenario: Imagen corrupta sin perder resultados

- **WHEN** la imagen está corrupta o falta
- **THEN** el PDF declara «Imagen no disponible en este informe» y conserva el resumen y la conclusión

#### Scenario: Conclusión no autorizada

- **WHEN** el rol activo no tiene permiso de lectura clínica para incluir la conclusión
- **THEN** el informe declara que la conclusión no es verificable y no imprime sus observaciones

### Requirement: Consolidado clínico compacto con conclusiones autorizadas

El consolidado SHALL mantener la ausencia de imágenes, presentar resumen y secciones compactas sin
salto de página obligatorio por análisis, ordenar de forma determinista, escapar todo texto dinámico antes de construir párrafos y mostrar
la conclusión de cada inferencia cuando esté autorizada o declarar revisión pendiente. Cada página
SHALL llevar pie con caso, identificador y número.

#### Scenario: Tres análisis con conclusión y pendiente

- **WHEN** se consolida un caso con tres análisis y solo uno tiene conclusión autorizada
- **THEN** el PDF muestra la conclusión autorizada, declara revisión pendiente en los otros dos y evita páginas casi vacías

### Requirement: Identificador de contenido y huella de archivo verificables

El identificador `REP-` SHALL derivarse de un snapshot canónico de campos incluidos, versión de
plantilla, decisiones y recursos efectivamente incluidos. La huella SHA-256 SHALL corresponder al
PDF exacto y ambas se auditarán en `REPORT_DOWNLOAD` sin observaciones clínicas. La verificación
SHALL distinguir huella exacta de identificador de contenido y resolver eventos históricos.

#### Scenario: Un byte alterado no coincide

- **WHEN** se consulta una huella SHA-256 que no coincide con ninguna descarga auditada de la institución
- **THEN** la respuesta es 404 `not_found`

#### Scenario: Identificador no prueba integridad del archivo

- **WHEN** se consulta el identificador `REP-` de una descarga auditada
- **THEN** la respuesta informa que acredita contenido y no que el archivo sea íntegro
