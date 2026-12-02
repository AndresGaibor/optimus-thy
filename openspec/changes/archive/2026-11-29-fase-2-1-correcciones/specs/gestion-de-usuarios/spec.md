# Specification: gestión de usuarios

## ADDED Requirements

### Requirement: anchos de tabla

En escritorio, la tabla SHALL reservar 80 px para Estado y entre 112 y 128 px para Acciones. El espacio restante SHALL repartirse 43 % para Usuario, 22 % para Institución y 35 % para Roles. Las filas SHALL medir al menos 52 px y crecer con el contenido.

#### Scenario: escritorio de referencia

- **GIVEN** un viewport de 1366 px
- **WHEN** se mide la cabecera de la tabla
- **THEN** las tres primeras columnas respetan la proporción 43/22/35 del espacio disponible
- **AND** Estado mide 80 px y Acciones 128 px

#### Scenario: móvil

- **GIVEN** un viewport de 390 px
- **WHEN** se muestra la tabla
- **THEN** solo permanece la columna compacta de acciones con el disparador del menú
- **AND** no aparece una columna de 128 px para acciones

## MODIFIED Requirements

### Requirement: Identidad unificada

La tabla SHALL mostrar nombre y correo en una sola columna «Usuario», con el nombre como línea principal y el correo como línea secundaria.

#### Scenario: Fila con nombre y correo

- **WHEN** el listado devuelve un usuario con nombre
- **THEN** la primera línea de la celda muestra el nombre en semibold y la segunda el correo en color secundario
- **AND** no existen columnas separadas de correo y nombre

#### Scenario: Usuario sin nombre

- **WHEN** el usuario no tiene nombre registrado
- **THEN** la celda muestra «Sin nombre» y conserva el correo

#### Scenario: Datos largos

- **WHEN** el nombre o el correo exceden el ancho de la columna
- **THEN** el contenido se envuelve en varias líneas sin truncar el nombre
- **AND** el correo conserva todos sus caracteres y la fila crece en altura
- **AND** la fila no provoca desbordamiento horizontal de la página
