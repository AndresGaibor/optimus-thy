# superficie-de-datos Specification

## Purpose
TBD - created by archiving change 2026-11-29-fase-2-tablero. Update Purpose after archive.

## Requirements

### Requirement: superficie única

`DataPanel` SHALL componer una sola superficie con fondo `surface`, borde `border` de 1 px y radio `card`, sin sombra ni padding exterior común.

#### Scenario: filtros, contenido y pie
- **GIVEN** un panel con filtros, tabla y paginación
- **WHEN** se renderiza
- **THEN** los filtros tienen padding de 16 px y divisor inferior
- **AND** la tabla ocupa el ancho completo sin padding exterior
- **AND** el pie tiene padding horizontal de 16 px, altura mínima de 40 px y divisor superior

### Requirement: tablas integradas

La tabla SHALL poder eliminar su radio propio mediante `containerClassName` cuando forme parte de `DataPanel`, sin cambiar el aspecto global del resto de tablas.

#### Scenario: tabla dentro del panel
- **GIVEN** una tabla integrada
- **WHEN** se compara con una tabla suelta
- **THEN** solo la integrada pierde el radio exterior
