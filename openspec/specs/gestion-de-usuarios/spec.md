# gestion-de-usuarios Specification

## Purpose
Presentar la administración de usuarios como una tabla de producción: una identidad por fila, roles legibles como información, estado de solo lectura y acciones explícitas.

## Requirements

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

### Requirement: Roles como texto

La columna «Roles» SHALL mostrar las etiquetas separadas por « · » en texto, sin insignias por rol.

#### Scenario: Varios roles

- **WHEN** un usuario tiene más de un rol
- **THEN** la celda muestra «Administrador · Médico · Investigador» en la misma celda
- **AND** los roles pueden ocupar más de una línea

### Requirement: Estado de solo lectura

La columna «Estado» SHALL mostrar «Activo» o «Inactivo» como indicador textual, sin control que cambie el estado desde la celda.

#### Scenario: Cambio de estado

- **WHEN** el administrador quiere cambiar el estado de una cuenta
- **THEN** la operación vive en el menú de acciones de la fila
- **AND** desactivar pide confirmación y activar no la pide
- **AND** la fila refleja el estado devuelto por el servidor

### Requirement: Acciones de fila

«Editar» y «Gestionar roles» SHALL estar visibles en cada fila; el menú de tres puntos SHALL contener únicamente Activar o Desactivar.

#### Scenario: Uso con teclado

- **WHEN** el foco está en el disparador del menú y se pulsa Enter
- **THEN** el menú se abre con el foco en su primer elemento
- **AND** Escape lo cierra y devuelve el foco al disparador

### Requirement: Paginación informativa

La paginación SHALL indicar el recuento visible sobre el total filtrado y SHALL ocultar los controles cuando solo hay una página.

#### Scenario: Una sola página

- **WHEN** el total filtrado cabe en una página
- **THEN** se muestra «Mostrando N de N usuarios» y no aparecen botones de navegación

#### Scenario: Varias páginas

- **WHEN** el total filtrado supera el tamaño de página
- **THEN** se muestra «Mostrando A–B de N usuarios» con Anterior y Siguiente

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
