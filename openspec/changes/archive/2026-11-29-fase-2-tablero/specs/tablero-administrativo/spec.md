# Specification: tablero administrativo

## ADDED Requirements

### Requirement: lectura operativa

El tablero SHALL mostrar el volumen real, la actividad agrupada y el estado de los servicios, con una acción manual «Actualizar» y sin polling.

#### Scenario: actualización manual
- **GIVEN** datos cargados
- **WHEN** el administrador pulsa «Actualizar»
- **THEN** se solicita el tablero una sola vez y el botón queda deshabilitado mientras dura la solicitud

### Requirement: aviso operativo

El aviso SHALL derivarse solo de `tablero.servicios`: danger si hay caídos, warning si solo hay degradados y ausente si todos están operativos. Sin información de servicios no se afirmará que están operativos.

#### Scenario: servicio caído
- **GIVEN** un servicio con estado `caido`
- **WHEN** se renderiza el tablero
- **THEN** aparece un Callout danger que nombra el servicio y su estado

### Requirement: actividad legible

Cada fila de actividad SHALL mostrar una etiqueta humana cuando exista un mapeo fiable y el código original en una segunda línea, con total y última actividad.

#### Scenario: código desconocido
- **GIVEN** un código sin traducción
- **WHEN** se lista la actividad
- **THEN** se muestra el código original como etiqueta y no se inventa una traducción
