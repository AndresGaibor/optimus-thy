# Specification: auditoria (delta)

## MODIFIED Requirements

### Requirement: Origen de la solicitud

El backend SHALL obtener la dirección del cliente a través de las cabeceras del proxy
(`CF-Connecting-IP`, `X-Real-IP` y `X-Forwarded-For`) y SHALL confiar en ellas solo cuando la
solicitud provenga de un par confiable: bucle local o red privada. Al recorrer
`X-Forwarded-For`, SHALL descartar las direcciones de proxy y SHALL usar la dirección pública del
cliente. Sin cabeceras válidas, SHALL conservar la dirección de la conexión.

#### Scenario: Solicitud a través del proxy

- **WHEN** el proxy reenvía una solicitud con `X-Forwarded-For`
- **THEN** el evento registra la dirección del cliente, no la del proxy

#### Scenario: Solicitud a través del túnel y del proxy

- **WHEN** Cloudflare reenvía una solicitud con `CF-Connecting-IP` y nginx la entrega desde una
  dirección privada
- **THEN** el evento registra la dirección del cliente, no la del túnel ni la del proxy

#### Scenario: Cadena de proxies

- **WHEN** la solicitud trae `X-Forwarded-For` con la dirección del cliente seguida de saltos de
  proxy
- **THEN** el evento registra la dirección pública del cliente
- **AND** no registra `127.0.0.1` ni una dirección de la red interna de Docker

#### Scenario: Solicitud de un par no confiable

- **WHEN** la solicitud llega de una dirección pública con cabeceras de reenvío falsificadas
- **THEN** el backend no usa esas cabeceras y registra la dirección de la conexión

### Requirement: Detalle técnico disponible sin salir de la página

La bitácora SHALL abrir el detalle técnico de un evento en un panel lateral modal, con nombre
accesible propio, sin navegar fuera de la pantalla. El panel SHALL mostrar el tipo de actividad,
el recurso afectado con su tipo y su identificador completo copiable, la IP de origen y el agente
de usuario, además de los metadatos con un nombre legible. Al cerrarlo SHALL conservar los
filtros, el orden, la página y la posición de la lista. La pantalla SHALL seguir siendo de solo
lectura.

#### Scenario: Abrir detalle

- **WHEN** el administrador activa «Ver detalle» en una fila
- **THEN** se abre un panel lateral con fecha, usuario, evento, código, módulo, recurso, origen,
  agente de usuario y metadatos
- **AND** el panel se anuncia como diálogo con nombre accesible

#### Scenario: Recurso identificable

- **WHEN** el evento referencia un paciente, un caso, una ficha u otro objeto
- **THEN** el panel muestra el tipo de recurso y su identificador completo
- **AND** el administrador puede copiar el identificador

#### Scenario: Cerrar detalle

- **WHEN** el administrador cierra el panel con el botón de cierre o con Escape
- **THEN** los filtros, el orden, la página y la posición de la lista quedan como estaban
