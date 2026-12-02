# Specification: gestión de instituciones

## ADDED Requirements

### Requirement: encabezado y contenedor

La pantalla SHALL mostrar el título «Instituciones», la descripción exacta «Gestiona las instituciones y su disponibilidad en el sistema.» y la acción «Nueva institución» alineada a la derecha en escritorio. La tabla SHALL vivir en un contenedor sin padding redundante alrededor de las filas.

#### Scenario: escritorio

- **GIVEN** la pantalla de instituciones
- **WHEN** se renderiza en escritorio
- **THEN** título, descripción y acción forman un solo encabezado
- **AND** la tabla no añade separación horizontal extra respecto de su contenedor

### Requirement: cuatro columnas y acciones

La tabla SHALL mostrar exactamente cuatro columnas: institución con nombre y código, usuarios activos, estado y acciones. No SHALL existir una columna separada para el código. «Editar» SHALL permanecer visible junto al menú de tres puntos, y el menú SHALL ofrecer únicamente Activar o Desactivar.

#### Scenario: acciones de una institución

- **GIVEN** una institución listada
- **WHEN** se inspecciona su fila
- **THEN** la fila tiene cuatro celdas
- **AND** «Editar» es visible
- **AND** el menú solo contiene la acción de estado

#### Scenario: tableta y móvil

- **GIVEN** un ancho menor que el de escritorio
- **WHEN** se renderiza la tabla
- **THEN** la información esencial permanece visible y no hay desbordamiento horizontal global
