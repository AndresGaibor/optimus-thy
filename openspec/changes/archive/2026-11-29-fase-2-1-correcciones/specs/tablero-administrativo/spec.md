# Specification: tablero administrativo

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: actividad legible

Cada fila de actividad SHALL mostrar una etiqueta humana cuando exista un mapeo fiable, el código original en una segunda línea, el total y la última actividad. Para un código sin mapeo SHALL mostrar «Otro evento» como etiqueta y conservar el código original; no SHALL inventar una traducción específica.

#### Scenario: código desconocido

- **GIVEN** un código sin traducción
- **WHEN** se lista la actividad
- **THEN** la etiqueta es «Otro evento» y el código original sigue visible
