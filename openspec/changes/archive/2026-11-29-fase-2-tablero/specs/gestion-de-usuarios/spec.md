# Specification: gestión de usuarios

## ADDED Requirements

### Requirement: superficie integrada

Usuarios SHALL usar `DataPanel` con filtros en la zona superior, tabla inmediatamente después y paginación en el pie, conservando estados, ordenación y callbacks.

#### Scenario: sin espacio adicional
- **GIVEN** el listado cargado
- **WHEN** se inspecciona el divisor de filtros
- **THEN** no hay 16 px adicionales antes del encabezado de tabla

### Requirement: tabla adaptable

Las filas SHALL medir 52–56 px como mínimo y permitir crecimiento. En móvil SHALL mostrarse solo el disparador del menú en una columna compacta, con Editar como primera acción y la información esencial visible.

#### Scenario: menú móvil
- **GIVEN** un viewport de 390 px
- **WHEN** se abre el menú de un usuario
- **THEN** la primera acción es Editar y no se reserva una columna de 128 px para acciones

### Requirement: acciones legibles

Las etiquetas visibles del menú SHALL ser «Gestionar roles», «Copiar correo», «Activar usuario» o «Desactivar usuario», con separador antes de la acción de estado y el correo solo en el nombre accesible cuando aporte contexto.

#### Scenario: cuenta propia
- **GIVEN** la cuenta con la sesión activa
- **WHEN** se abre su menú
- **THEN** la acción de desactivar está deshabilitada y explica por qué
