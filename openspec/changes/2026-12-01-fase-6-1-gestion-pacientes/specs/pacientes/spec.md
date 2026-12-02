# pacientes Delta

## ADDED Requirements

### Requirement: Listado de pacientes con una sola superficie de datos

La pantalla SHALL integrar búsqueda, filtro de archivados, tabla y paginación en un `DataPanel`, con
debounce de 300 ms y paginación real de 20. El listado SHALL mostrar únicamente el código interno,
la cantidad de casos, la fecha de alta y el estado, sin datos de identidad.

#### Scenario: Búsqueda y paginación

- **WHEN** la persona busca por código o cambia de página
- **THEN** la consulta conserva `q`, `limite`, `desplazamiento` e `incluir_archivados`
- **AND** una respuesta anterior no sustituye los resultados de la búsqueda actual

#### Scenario: Estados excluyentes

- **WHEN** la consulta falla
- **THEN** se muestra únicamente el error con la acción Reintentar
- **AND** no se presenta el estado vacío

### Requirement: Alta protegida y duplicado explícito

El alta SHALL conservar los cuatro campos actuales, validar nombres, apellidos, documento y fecha de
nacimiento como fecha de calendario, impedir envíos simultáneos y mantener el diálogo abierto ante
errores. Un `409 posible_duplicado` SHALL mostrar una advertencia y requerir la acción explícita
«Registrar igualmente» para reenviar con `confirmar_duplicado`.

#### Scenario: Doble envío

- **WHEN** la persona pulsa dos veces «Registrar paciente» antes de recibir respuesta
- **THEN** se envía una sola petición

#### Scenario: Datos inválidos o error de red

- **WHEN** la validación o la red falla
- **THEN** el diálogo permanece abierto y conserva los datos introducidos

### Requirement: Inspector del paciente y casos

El detalle SHALL abrirse como inspector lateral con el `PacienteDetalle` real, mostrar código, estado,
fecha de alta y cantidad de casos, y listar los casos clínicos con su enlace. Una respuesta incompleta
SHALL tratarse como error, nunca como un detalle válido con cero casos.

#### Scenario: Respuesta fuera de orden

- **WHEN** se cierra el inspector o se abre otro paciente antes de recibir la respuesta
- **THEN** la respuesta anterior se descarta

### Requirement: Confirmación de archivado

Archivar y desarchivar SHALL pedir confirmación, mostrar el código interno y conservar el diálogo ante
errores. La operación SHALL bloquear envíos duplicados y el cierre mientras está en curso; el estado
archivado SHALL determinarse con `archivado_en != null`.

#### Scenario: Cierre durante la petición

- **WHEN** la persona intenta cerrar el diálogo mientras la petición está en curso
- **THEN** el diálogo permanece abierto y no se repite la operación
