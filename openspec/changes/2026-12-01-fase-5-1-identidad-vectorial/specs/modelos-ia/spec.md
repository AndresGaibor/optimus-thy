# modelos-ia Delta

## ADDED Requirements

### Requirement: Reconciliación solo de cierres inciertos

La subida SHALL distinguir un rechazo HTTP explícito de una pérdida de respuesta en la etapa de
cierre. Solo SHALL reconciliar el cierre incierto y solo SHALL anunciar éxito si aparece una
versión que no existía antes de comenzar la operación. Un rechazo explícito SHALL conservar el
formulario sin reintentar la instalación.

#### Scenario: Versión duplicada rechazada

- **WHEN** el cierre responde 409 o 422 porque la versión ya existe o no es válida
- **THEN** la interfaz muestra el error y conserva archivo, nombre y versión
- **AND** no consulta el listado para declarar un éxito

#### Scenario: Cierre con respuesta perdida

- **WHEN** el cierre pierde la respuesta pero la consulta posterior encuentra una versión nueva
- **THEN** la interfaz la registra como completada
- **AND** deja de ofrecer una segunda subida

#### Scenario: Versión preexistente

- **WHEN** la consulta posterior solo encuentra una versión que ya existía antes de la subida
- **THEN** la interfaz informa que el estado es incierto
- **AND** no anuncia que el modelo se registró
