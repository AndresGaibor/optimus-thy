# observabilidad-errores Specification

## Purpose

Registrar y consultar errores inesperados de frontend y backend dentro de la propia aplicación,
sin servicios externos y sin almacenar datos clínicos ni personales innecesarios.

## Requirements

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

### Requirement: Captura de errores inesperados del frontend

El frontend SHALL reportar errores de render capturados por `ErrorBoundary`, errores globales de
ventana y promesas rechazadas sin manejar mediante `POST /observabilidad/errores`, con un
payload mínimo que incluye mensaje, tipo, traza, ruta normalizada y origen `frontend`. El envío
SHALL usar credenciales para asociar la sesión cuando exista, SHALL deduplicar ocurrencias
idénticas en una ventana corta y SHALL NOT propagar fallos del propio reporte.

#### Scenario: Error de render

- **WHEN** un componente lanza un error durante el render
- **THEN** el `ErrorBoundary` muestra su pantalla de error
- **AND** envía el error al backend con la ruta actual sin query string

#### Scenario: Promesa rechazada sin manejar

- **WHEN** se produce un `unhandledrejection`
- **THEN** se envía el error al backend con origen `frontend`

### Requirement: Saneo y límites de ingesta

El endpoint `POST /observabilidad/errores` SHALL validar y limitar los campos recibidos, SHALL
redactar correos, tokens, query strings y secuencias largas de dígitos antes de guardar, y SHALL
NOT almacenar cuerpo de petición, parámetros de consulta ni datos clínicos. La ingesta SHALL
funcionar con sesión autenticada y sin sesión, bajo el límite de peticiones existente.

#### Scenario: Payload con datos sensibles

- **WHEN** el mensaje o la traza contienen un correo, un token o una query string
- **THEN** lo guardado no contiene esos valores y conserva la información técnica acotada

#### Scenario: Payload fuera de límite

- **WHEN** el mensaje o la traza superan los límites permitidos o tienen un tipo inválido
- **THEN** la API responde 422 sin guardar filas

### Requirement: Agrupación y consulta desde administración

El administrador con permiso `auditoria.leer` SHALL poder listar errores agrupados por huella con
origen, tipo, mensaje, ruta, conteo de ocurrencias, primera y última fecha, y estado resuelto;
filtrar por origen y estado, paginar, ver el detalle de una huella con la última traza y sus
últimas ocurrencias. El listado SHALL NOT exponer datos de otra institución.

#### Scenario: Listar errores pendientes

- **WHEN** el administrador abre «Errores» en el panel
- **THEN** ve los grupos ordenados por última ocurrencia con su conteo y origen
- **AND** puede filtrar por origen y por pendiente o resuelto

#### Scenario: Detalle de una huella

- **WHEN** el administrador abre el detalle de un grupo
- **THEN** se muestra la traza saneada, la ruta, el `request_id` y las últimas ocurrencias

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
