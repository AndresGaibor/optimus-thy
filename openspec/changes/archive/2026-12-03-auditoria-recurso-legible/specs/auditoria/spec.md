# Specification: auditoria (delta)

## ADDED Requirements

### Requirement: Nombre legible del recurso afectado

El listado de la bitácora SHALL incluir el nombre legible del recurso referenciado por cada
evento, resuelto en el momento de la consulta y limitado a la institución de quien consulta.
Cuando el recurso no exista o el evento no tenga identificador, el nombre SHALL quedar vacío. El
nombre SHALL mostrarse en la tabla y en el panel de detalle junto al identificador completo, sin
copiar datos personales a la tabla `auditoria` ni modificar el CSV exportado.

#### Scenario: Usuario creado

- **WHEN** el administrador consulta un evento de creación de usuario
- **THEN** la fila muestra el correo del usuario creado
- **AND** el panel muestra además su identificador completo copiable

#### Scenario: Paciente o caso consultado

- **WHEN** el evento referencia un paciente o un caso
- **THEN** la fila muestra su seudónimo o su código de caso, no solo el UUID

#### Scenario: Recurso borrado o inexistente

- **WHEN** el identificador del evento ya no corresponde a ningún recurso
- **THEN** el listado responde sin error y deja el nombre vacío
