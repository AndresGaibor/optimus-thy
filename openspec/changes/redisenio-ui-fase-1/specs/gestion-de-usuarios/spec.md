# Spec Delta

## MODIFIED Requirements

### Requirement: Identidad unificada

La tabla SHALL mostrar nombre y correo en una sola columna «Usuario», con el nombre como línea principal de 14 px y peso 500 y el correo como línea secundaria de 13 px en color secundario. No SHALL añadir avatares decorativos.

#### Scenario: Fila con nombre y correo

- **WHEN** el listado devuelve un usuario con nombre
- **THEN** la primera línea de la celda muestra el nombre en 14 px con peso 500 y la segunda el correo en 13 px con color secundario
- **AND** no existen columnas separadas de correo y nombre

#### Scenario: Usuario sin nombre

- **WHEN** el usuario no tiene nombre registrado
- **THEN** la celda muestra «Sin nombre» y conserva el correo

#### Scenario: Datos largos

- **WHEN** el nombre o el correo exceden el ancho de la columna
- **THEN** el texto se recorta con puntos suspensivos y el valor completo queda disponible
- **AND** la fila no provoca desbordamiento horizontal de la página

### Requirement: Acciones de fila

«Editar» SHALL estar visible en cada fila como botón ghost de tamaño pequeño. El menú de tres puntos SHALL contener «Gestionar roles», «Copiar correo» y «Activar usuario» o «Desactivar usuario» según el estado real. Desactivar SHALL usar tono de peligro, pedir confirmación y conservar la protección de la propia cuenta.

#### Scenario: Menú de acciones completo

- **WHEN** el administrador abre el menú de una fila
- **THEN** ve Gestionar roles, Copiar correo y la acción de estado correspondiente
- **AND** «Editar» sigue visible fuera del menú

#### Scenario: Propia cuenta

- **WHEN** la fila corresponde a la cuenta autenticada
- **THEN** la opción de desactivar permanece deshabilitada y explica el motivo

#### Scenario: Uso con teclado

- **WHEN** el foco está en el disparador del menú y se pulsa Enter, Space, ArrowDown o ArrowUp
- **THEN** el menú se abre con el foco en la opción correspondiente
- **AND** las flechas, Home y End recorren las opciones; Escape cierra y devuelve el foco al disparador
- **AND** el menú se limita al viewport y abre hacia arriba si no hay espacio debajo

### Requirement: Paginación informativa

La paginación SHALL integrarse al pie de la superficie de datos. Con una sola página SHALL mostrar «1 usuario» o «N usuarios» y no SHALL mostrar controles de navegación. Con varias páginas SHALL conservar el rango, el total filtrado y los controles Anterior y Siguiente.

#### Scenario: Una sola página

- **WHEN** el total filtrado cabe en una página
- **THEN** se muestra «1 usuario» o «N usuarios»
- **AND** no aparecen botones de navegación

#### Scenario: Varias páginas

- **WHEN** el total filtrado supera el tamaño de página de 25
- **THEN** se muestra el rango y el total filtrado con Anterior y Siguiente
- **AND** los controles se deshabilitan cuando no hay página anterior o siguiente
