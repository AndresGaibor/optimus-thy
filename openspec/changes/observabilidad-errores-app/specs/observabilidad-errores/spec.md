# observabilidad-errores Specification

## ADDED Requirements

### Requirement: Registro de errores inesperados del backend

El backend SHALL persistir cada excepción no controlada que produzca un error 500 en
`errores_app` con origen `backend`, tipo, mensaje y traza saneados, ruta, método y `request_id`,
sin modificar la respuesta 500 ni el log existente. Un fallo al guardar el error SHALL NOT
cambiar la respuesta al cliente.

#### Scenario: Excepción no controlada

- **WHEN** una ruta de la API lanza una excepción no controlada
- **THEN** la respuesta es 500 con el sobre de error habitual
- **AND** queda una fila en `errores_app` con origen `backend`, tipo, traza saneada y el
  `request_id` de la petición

#### Scenario: Fallo de persistencia del error

- **WHEN** la escritura en `errores_app` falla durante el manejo de una excepción
- **THEN** la respuesta sigue siendo 500 y el fallo solo queda en el log

### Requirement: Captura de advertencias y errores no fatales

El backend SHALL registrar como advertencias (`severidad=warning`, componente `http`) las respuestas
4xx distintas de 401, incluyendo permiso denegado (403), recurso no encontrado (404), conflicto
(409), validación (422) y límite de peticiones (429), sin duplicar los errores 500 ni registrar
las peticiones al propio endpoint de observabilidad. Los logs de petición SHALL usar nivel warning
para 4xx y error para 5xx. El worker SHALL registrar advertencias cuando un trabajo vence por
tiempo o no tiene manejador disponible.

#### Scenario: Error de permiso o recurso inexistente

- **WHEN** una petición autenticada recibe 403 o una ruta responde 404
- **THEN** la respuesta no cambia y queda una fila de advertencia con componente `http`, código
  HTTP, código estable de error, método, ruta normalizada y usuario cuando exista

#### Scenario: Trabajo vencido o sin manejador

- **WHEN** el worker recupera un trabajo que excedió su plazo o encuentra un tipo sin manejador
- **THEN** queda una advertencia de componente `worker` con el identificador y tipo de trabajo

### Requirement: Captura de errores inesperados del frontend

El frontend SHALL reportar errores de render capturados por `ErrorBoundary`, errores globales de
ventana, promesas rechazadas sin manejar, fallos de red, respuestas HTTP no exitosas de la API,
errores y advertencias de consola y recursos que no cargan mediante `POST /observabilidad/errores`,
con un payload mínimo que incluye mensaje, tipo, traza, ruta normalizada, origen `frontend`,
severidad, componente, método, códigos HTTP y de error cuando existan, versión de la app y contexto
acotado. El envío SHALL usar credenciales para asociar la sesión cuando exista, SHALL deduplicar
ocurrencias idénticas en una ventana corta y SHALL NOT propagar fallos del propio reporte. Las
respuestas 401 y las peticiones abortadas SHALL NOT reportarse como errores; las 403 SHALL
reportarse como advertencia.

#### Scenario: Error de render

- **WHEN** un componente lanza un error durante el render
- **THEN** el `ErrorBoundary` muestra su pantalla de error
- **AND** envía el error al backend con la ruta actual sin query string

#### Scenario: Promesa rechazada sin manejar

- **WHEN** se produce un `unhandledrejection`
- **THEN** se envía el error al backend con origen `frontend`

 #### Scenario: Fallo de red o respuesta HTTP de la API

- **WHEN** una petición de la aplicación falla por red o responde 4xx/5xx (salvo 401)
- **THEN** se envía un aviso para 4xx o un error para 5xx con componente `api`, método, ruta
  normalizada, código HTTP y código de error del sobre cuando exista

#### Scenario: Errores y advertencias de consola

- **WHEN** la aplicación llama a `console.error` o `console.warn`
- **THEN** se conserva la salida original en consola y se envía un reporte con componente `ui` y
  severidad error o warning respectivamente

#### Scenario: Recurso que no carga

- **WHEN** una imagen, script, hoja de estilos, video o audio no carga
- **THEN** se envía un aviso con componente `recursos` y la ruta normalizada del recurso

### Requirement: Saneo y límites de ingesta

El endpoint `POST /observabilidad/errores` SHALL validar y limitar los campos recibidos, SHALL
redactar correos, tokens, query strings y secuencias largas de dígitos antes de guardar, y SHALL
NOT almacenar cuerpo de petición, parámetros de consulta ni datos clínicos. La ingesta SHALL
funcionar con sesión autenticada y sin sesión, bajo el límite de peticiones existente.

#### Scenario: Payload con datos sensibles

- **WHEN** el mensaje o la traza contienen un correo, un token o una query string
- **THEN** lo guardado no contiene esos valores y conserva la información técnica acotada
  en severidad, componente, códigos, versión y contexto acotado

#### Scenario: Payload fuera de límite

- **WHEN** el mensaje o la traza superan los límites permitidos o tienen un tipo inválido
- **THEN** la API responde 422 sin guardar filas

### Requirement: Agrupación y consulta desde administración

El administrador con permiso `auditoria.leer` SHALL poder listar errores agrupados por huella con
origen, tipo, mensaje, ruta, conteo de ocurrencias, primera y última fecha, estado resuelto,
severidad, componente, códigos HTTP/de error y usuario; filtrar por origen, estado, severidad,
componente y texto, paginar, ver el detalle de una huella con la última traza, versión, contexto
y sus últimas ocurrencias, y consultar estadísticas de pendientes, resueltos, ocurrencias de 24
horas y 7 días, serie por día y principales rutas y tipos. El listado SHALL NOT exponer datos de
otra institución.

#### Scenario: Listar errores pendientes

- **WHEN** el administrador abre «Errores» en el panel
- **THEN** ve las métricas de pendientes, resueltos, ocurrencias de 24 horas y 7 días, la serie
  por día y los grupos ordenados por última ocurrencia con su conteo, origen y severidad
- **AND** puede filtrar por origen, estado, severidad, componente y texto

#### Scenario: Detalle de una huella

- **WHEN** el administrador abre el detalle de un grupo
- **THEN** se muestra la traza saneada, la ruta, el `request_id`, severidad, componente, códigos,
  versión, usuario, contexto y las últimas ocurrencias

#### Scenario: Estadísticas y filtros combinados

- **WHEN** el administrador filtra por severidad, componente o texto
- **THEN** el listado refleja los filtros y conserva las estadísticas generales del período

### Requirement: Resolución de errores

El administrador SHALL poder marcar como resuelto un grupo de errores; la operación actualiza las
ocurrencias pendientes de esa huella con la hora del servidor y el usuario que resolvió. Una
ocurrencia nueva posterior SHALL volver a mostrar el grupo como pendiente.

#### Scenario: Marcar como resuelto

- **WHEN** el administrador pulsa «Marcar como resuelto» en un grupo pendiente
- **THEN** el grupo pasa a resuelto y conserva la fecha y el usuario de resolución

#### Scenario: Reaparición del error

- **WHEN** llega una nueva ocurrencia de una huella resuelta
- **THEN** el grupo vuelve a aparecer como pendiente

### Requirement: Retención de errores

La purga operativa SHALL eliminar las ocurrencias de `errores_app` anteriores a
`RETENCION_ERRORES_DIAS` (90 días por defecto) cuando `PURGA_HABILITADA` esté activo, y SHALL
contar candidatos sin borrar cuando esté desactivado.

#### Scenario: Purga activa

- **WHEN** la purga se ejecuta con `PURGA_HABILITADA=true`
- **THEN** se eliminan las ocurrencias anteriores al corte y se informa la cantidad
