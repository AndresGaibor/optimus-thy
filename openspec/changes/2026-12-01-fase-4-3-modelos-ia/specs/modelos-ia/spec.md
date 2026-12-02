# Specification: modelos-ia (delta)

## ADDED Requirements

### Requirement: administración visual de versiones

La pantalla de Modelos de IA SHALL mostrar el modelo activo en una superficie independiente y las versiones registradas en una tabla dentro de `DataPanel`, con nombre y versión agrupados, hash abreviado copiable, fecha, estado y acción de activación.

#### Scenario: modelo activo

- **GIVEN** una versión activa y otra inactiva
- **WHEN** se abre la pantalla
- **THEN** el panel muestra nombre, versión, fecha y SHA-256 abreviado del modelo activo
- **AND** la tabla muestra ambas versiones y solo la inactiva ofrece «Activar»

#### Scenario: hashes duplicados

- **GIVEN** dos versiones con el mismo nombre
- **WHEN** el administrador copia el hash de una fila
- **THEN** se copia el SHA-256 completo de esa fila

### Requirement: subida por fragmentos con procesamiento independiente

El diálogo SHALL aceptar un único paquete ZIP mediante `FileDropzone`, SHALL validar extensión, tamaño y límite antes de enviar y SHALL mostrar el progreso según los fragmentos confirmados. Al confirmarse el último fragmento SHALL mantener un estado propio de procesamiento mientras el servidor valida el paquete.

#### Scenario: paquete de varios fragmentos

- **GIVEN** un ZIP de más de un fragmento
- **WHEN** se completa cada fragmento
- **THEN** el porcentaje avanza solo con los fragmentos confirmados
- **AND** al llegar al 100 % se muestra «Procesando y validando el paquete…»

#### Scenario: paquete rechazado

- **GIVEN** un ZIP que el servidor rechaza al cerrar
- **WHEN** responde el error
- **THEN** el diálogo conserva archivo, nombre y versión y muestra el motivo

### Requirement: reconciliación de resultados inciertos

Cuando la respuesta final de la subida se pierde, la pantalla SHALL consultar el listado antes de ofrecer una segunda subida y SHALL registrar la versión encontrada. La activación SHALL confirmarse con el servidor y volver a consultar el listado; no SHALL marcar un modelo como activo antes de la respuesta.

#### Scenario: cierre perdido

- **GIVEN** un paquete que quedó registrado aunque el cierre falló en red
- **WHEN** termina la subida
- **THEN** la pantalla consulta el listado, encuentra la versión y la registra sin duplicar
- **AND** informa que la nueva versión está inactiva

#### Scenario: activación en curso

- **GIVEN** una activación pendiente de respuesta
- **WHEN** el diálogo muestra «Activando modelo…»
- **THEN** la tabla conserva el modelo activo anterior
- **AND** solo cambia cuando el servidor confirma y el listado se actualiza

### Requirement: exclusión de operaciones de modelos

Subir, activar y actualizar el listado SHALL impedir operaciones simultáneas, proteger contra envíos duplicados y conservar el formulario ante errores. Las acciones SHALL deshabilitarse mientras haya una operación en curso.

#### Scenario: doble confirmación de activación

- **GIVEN** una activación en curso
- **WHEN** se pulsa dos veces «Confirmar activación»
- **THEN** solo se envía una petición
- **AND** el diálogo no se cierra hasta conocer el resultado
