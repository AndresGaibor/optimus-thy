# Specification: gestión de instituciones

## ADDED Requirements

### Requirement: superficie y contador

Instituciones SHALL usar `DataPanel` sin filtros, con la tabla como contenido y el contador como pie («1 institución» / «N instituciones»).

#### Scenario: una institución
- **GIVEN** una sola institución
- **WHEN** se renderiza el pie
- **THEN** el texto es «1 institución»

### Requirement: columnas y acciones

La tabla SHALL mostrar institución (nombre y código), usuarios activos, estado y acciones. Editar SHALL ser un botón ghost y el menú SHALL ofrecer Activar o Desactivar, conservando la confirmación existente.

#### Scenario: desactivar
- **GIVEN** una institución activa
- **WHEN** se elige Desactivar en el menú
- **THEN** se abre el diálogo de confirmación existente y no se ejecuta el cambio sin confirmar
