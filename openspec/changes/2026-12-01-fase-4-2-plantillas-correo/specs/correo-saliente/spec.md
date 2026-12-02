# Specification: correo saliente (delta)

## ADDED Requirements

### Requirement: composición de la pestaña Plantilla

La pestaña SHALL mostrar una barra de acciones con el título «Recuperación de contraseña» y el estado real de la plantilla, y debajo un panel de edición y una vista previa en dos columnas con el editor a la izquierda.

#### Scenario: escritorio y ventana estrecha

- **GIVEN** la pestaña Plantilla con la plantilla cargada
- **WHEN** el ancho disponible admite dos columnas
- **THEN** el editor ocupa aproximadamente el 44 % y la vista previa el 56 %
- **AND** por debajo del breakpoint se apilan sin desbordamiento horizontal

### Requirement: borradores de Diseño y HTML

El editor SHALL conservar los campos visuales y el HTML como borradores distintos al alternar de modo, sin convertir ni sobrescribir ninguno, y SHALL advertir que el modo guardado determina la plantilla efectiva.

#### Scenario: alternar modos

- **GIVEN** un borrador con cambios en ambos modos
- **WHEN** se alterna entre Diseño y HTML
- **THEN** cada modo conserva su contenido
- **AND** el guardado envía solo asunto, modo y el cuerpo del modo activo

### Requirement: inserción de variables

Cada acción de variable SHALL insertar el marcador reemplazando la selección recordada, restaurar el foco y el cursor, y funcionar aunque el control haya perdido el foco.

#### Scenario: selección reemplazada

- **GIVEN** un campo con texto seleccionado
- **WHEN** se pulsa la acción de una variable admitida
- **THEN** la selección se sustituye por el marcador
- **AND** el cursor queda después del marcador y el texto seleccionado no se duplica

### Requirement: estados de la vista previa

La vista previa SHALL distinguir ausencia de vista, actualización, vigencia, desactualización y error; SHALL conservar la última respuesta válida y SHALL ofrecer reintento. El cuerpo SHALL ser exclusivamente el HTML devuelto por el servidor en un `iframe` con `sandbox` vacío.

#### Scenario: fallo con última vista válida

- **GIVEN** una vista previa vigente
- **WHEN** la siguiente petición falla
- **THEN** se conserva el HTML anterior, se marca como desactualizado y se muestra el aviso con «Reintentar»

#### Scenario: respuestas fuera de orden

- **GIVEN** dos peticiones de vista previa en curso
- **WHEN** responde primero la más reciente y después la anterior
- **THEN** el cuerpo mostrado corresponde a la petición más reciente

### Requirement: operaciones de la plantilla

Guardar, descartar y restaurar SHALL proteger contra solicitudes duplicadas. Guardar SHALL deshabilitarse sin cambios y conservar el borrador ante error. Descartar SHALL restaurar asunto, modo, ambos cuerpos y no ejecutar solicitudes. La restauración SHALL mantener el diálogo abierto hasta la respuesta correcta y no SHALL ofrecerse cuando la plantilla guardada ya es la de fábrica.

#### Scenario: error al guardar

- **GIVEN** un borrador con cambios
- **WHEN** el guardado responde con error
- **THEN** el borrador se conserva y el mensaje del servidor queda visible

### Requirement: prueba con la plantilla guardada

La acción «Enviar prueba» SHALL enviar la plantilla guardada y SHALL bloquearse con la causa visible si hay cambios pendientes en plantilla o SMTP, si el SMTP guardado está inactivo o sin contraseña, o si hay una operación en curso. No SHALL guardar el borrador automáticamente.

#### Scenario: borrador sin guardar

- **GIVEN** cambios pendientes en la plantilla
- **WHEN** se intenta enviar la prueba
- **THEN** la acción está deshabilitada y se explica que hay que guardar o descartar

## MODIFIED Requirements

### Requirement: estado de la prueba

El panel SHALL mostrar el resultado histórico con tono e icono: «Envío correcto» en success, «El envío falló» en danger y «Resultado no disponible» en neutral, sin inferir conectividad de que el correo esté activo.

#### Scenario: resultado desconocido

- **GIVEN** una prueba registrada sin resultado disponible
- **WHEN** se abre el panel
- **THEN** el estado es neutral y no se afirma que el servicio esté conectado

### Requirement: carga de la pantalla

La configuración SMTP y la plantilla SHALL cargarse de forma independiente, cada una con su error y su reintento, sin vaciar el editor ni sobrescribir el borrador del otro recurso.

#### Scenario: falla solo la plantilla

- **GIVEN** el servidor SMTP cargado
- **WHEN** falla la lectura de la plantilla
- **THEN** la pestaña del servidor sigue operativa y la de plantilla muestra el error con «Reintentar»

### Requirement: exclusión de operaciones SMTP

Guardar el servidor SHALL impedirse durante una prueba y durante operaciones de plantilla; probar SHALL impedirse durante guardados o restauraciones. La protección SHALL estar en los manejadores, no solo en los botones.

#### Scenario: guardar durante una prueba

- **GIVEN** una prueba de correo en curso
- **WHEN** se intenta guardar el servidor
- **THEN** no se envía la petición y el pie indica esperar a que termine la prueba

### Requirement: cambio de puerto

La detección de cambios SHALL incluir el puerto tal como se escribe: vaciarlo o dejarlo inválido SHALL contar como cambio pendiente y Descartar SHALL restaurarlo.

#### Scenario: puerto vacío

- **GIVEN** un puerto guardado de 587
- **WHEN** se vacía el campo
- **THEN** el formulario indica cambios sin guardar y Guardar queda disponible para validar
