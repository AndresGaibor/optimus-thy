# tablero-administrativo Specification

## Purpose
TBD - created by archiving change 2026-11-29-fase-2-tablero. Update Purpose after archive.

## Requirements

### Requirement: lectura operativa

El tablero SHALL mostrar el volumen real, la actividad agrupada y el estado de los servicios, con una acción manual «Actualizar» y sin polling.

#### Scenario: actualización manual
- **GIVEN** datos cargados
- **WHEN** el administrador pulsa «Actualizar»
- **THEN** se solicita el tablero una sola vez y el botón queda deshabilitado mientras dura la solicitud

### Requirement: aviso operativo

El aviso SHALL derivarse solo de `tablero.servicios`: danger si hay caídos, warning si solo hay degradados y ausente si todos están operativos. Sin información de servicios no se afirmará que están operativos.

#### Scenario: servicio caído
- **GIVEN** un servicio con estado `caido`
- **WHEN** se renderiza el tablero
- **THEN** aparece un Callout danger que nombra el servicio y su estado

### Requirement: actividad legible

Cada fila de actividad SHALL mostrar una etiqueta humana cuando exista un mapeo fiable, el código original en una segunda línea, el total y la última actividad. Para un código sin mapeo SHALL mostrar «Otro evento» como etiqueta y conservar el código original; no SHALL inventar una traducción específica.

#### Scenario: código desconocido

- **GIVEN** un código sin traducción
- **WHEN** se lista la actividad
- **THEN** la etiqueta es «Otro evento» y el código original sigue visible

### Requirement: composición del tablero

El tablero SHALL ser una única `section` con un solo `h1` «Tablero del administrador», subtítulo y acción «Actualizar» en el encabezado. El orden SHALL ser aviso operativo, volumen de datos, actividad reciente y estado de los servicios.

#### Scenario: orden y raíz

- **GIVEN** el tablero cargado
- **WHEN** se inspecciona su estructura
- **THEN** existe una sola `section` raíz con un solo `h1`
- **AND** el aviso aparece antes del volumen
- **AND** actividad y servicios aparecen después del volumen

### Requirement: superficies y proporción

El volumen SHALL ocupar una sola superficie con cinco celdas separadas por divisores. Actividad y servicios SHALL ocupar dos superficies separadas en una rejilla 62/38 cuando el ancho lo permite y apilarse cuando no.

#### Scenario: escritorio y tableta

- **GIVEN** un ancho de escritorio
- **WHEN** se renderiza el tablero
- **THEN** actividad ocupa aproximadamente el 62 % y servicios el 38 %
- **AND** a ancho reducido las dos superficies se apilan sin desbordamiento horizontal
