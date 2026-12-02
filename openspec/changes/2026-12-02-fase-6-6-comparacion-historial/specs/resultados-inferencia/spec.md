# resultados-inferencia Delta

## ADDED Requirements

### Requirement: Orden de las inferencias recibido de la API

`ResultadosDelCaso` SHALL conservar el orden de las inferencias entregado por la API y NO SHALL
reordenarlas en el cliente. La selección SHALL seguir siendo por `id`.

#### Scenario: Inferencia solicitada inexistente

- **WHEN** la URL pide una inferencia que no pertenece al caso
- **THEN** se muestra «Inferencia no disponible»
- **AND** no se selecciona otra inferencia como si fuera la solicitada

### Requirement: Identificador corto y navegación

El identificador corto mostrado NO SHALL confundirse con el identificador usado en navegación. Una
inferencia solicitada inexistente SHALL informarse y permitir elegir otra.

#### Scenario: Identificador corto visible

- **WHEN** la pantalla muestra una inferencia
- **THEN** la navegación usa el identificador completo
- **AND** el texto abreviado no sustituye al identificador de la URL

### Requirement: Refresco de artefactos por tipo

En `ResultadoArtefactos`, el reintento de Original SHALL refrescar las imágenes; el de Máscara,
Superposición y MGAC SHALL refrescar los resultados. NO SHALL refrescar ambos recursos de forma
innecesaria.

#### Scenario: Reintento de la máscara

- **WHEN** la máscara falla y el usuario pulsa Reintentar
- **THEN** se refrescan los resultados, no las imágenes
- **AND** se reintenta la misma URL renovada

### Requirement: Invalidación del estado de artefactos

El estado de carga y error SHALL invalidarse al cambiar inferencia, nódulo o tipo de artefacto.
SHALL permitirse reintentar cuando la URL renovada sea idéntica, sin añadir parámetros a las URLs
firmadas ni registrarlas. NO SHALL generarse artefactos nuevos.

#### Scenario: Cambio de nódulo tras un error

- **WHEN** la máscara del nódulo 1 falló y se selecciona el nódulo 2
- **THEN** el error anterior no se muestra con el nódulo 2
- **AND** el visor vuelve a intentar cargar el recurso del nódulo 2

### Requirement: Estado incierto del registro de conclusión

El estado incierto SHALL mantenerse asociado a `casoId` e `inferenciaId` mientras no se pueda
determinar el resultado, incluso al cerrar el diálogo. Al reabrir, SHALL consultarse primero la
decisión real. `decisionInicial = null` NO SHALL reutilizarse como prueba de inexistencia.

#### Scenario: Reabrir tras una respuesta perdida

- **WHEN** el registro perdió la respuesta y el usuario cierra y reabre el diálogo
- **THEN** se consulta la decisión real antes de mostrar el formulario
- **AND** si sigue sin determinarse, se conserva la advertencia y no se envía otro POST

### Requirement: Lectura y autoría de la decisión recuperada

Si existe una decisión, SHALL mostrarse en lectura y actualizar el contenedor sin atribuir autoría
incorrecta. Una consulta negativa inmediata NO SHALL interpretarse como confirmación de que la
petición no se completará, y NO SHALL habilitarse un POST automático.

#### Scenario: Decisión recuperada al reabrir

- **WHEN** la consulta al reabrir encuentra una decisión registrada
- **THEN** se muestra la lectura de la decisión
- **AND** el contenedor se actualiza sin marcar al usuario como autor

### Requirement: Datos efímeros de la conclusión

Las observaciones SHALL mantenerse solo en memoria y NO SHALL registrarse en logs.

#### Scenario: Cierre del diálogo

- **WHEN** el usuario cierra el diálogo sin registrar
- **THEN** las observaciones no se persisten fuera de la pantalla
