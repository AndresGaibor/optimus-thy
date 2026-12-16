# expediente-clinico-operativo Delta

## ADDED Requirements

### Requirement: Encabezado compacto con identidad autorizada

El encabezado del caso SHALL presentar paciente, caso, fecha de creación, título, acciones y resumen
en una sola superficie compacta. La acción «Ver identidad» SHALL ser un control visible solo con
permiso `paciente.leer` y conservar el diálogo autorizado existente. La exportación del paciente
SHALL agruparse en las acciones secundarias del encabezado.

#### Scenario: Identidad visible para rol autorizado

- **WHEN** un médico con `paciente.leer` abre el encabezado de un caso
- **THEN** ve el botón «Ver identidad» y al activarlo se abre el diálogo de identidad autorizado
- **AND** sin permiso el botón no se ofrece

#### Scenario: Exportación en acciones secundarias

- **WHEN** el médico abre «Acciones del caso»
- **THEN** «Exportar datos del paciente» está en el menú secundario con su diálogo de confirmación
- **AND** sin permiso el ítem está deshabilitado con explicación

### Requirement: Ficha clínica en secciones plegables

La ficha SHALL organizar Antecedentes, Laboratorio, Características ecográficas y Citología y
diagnóstico en `Disclosure` independientes. Plegar o desplegar una sección NO SHALL perder valores
editados, cambiar el borrador, generar solicitudes ni modificar la URL. La barra de guardado y el
indicador de cambios pendientes SHALL permanecer visibles.

#### Scenario: Plegar conservando borrador

- **WHEN** el médico edita TSH, pliega Laboratorio y despliega Características ecográficas
- **THEN** el valor editado y el estado de cambios pendientes se conservan y no se realizan solicitudes

#### Scenario: Error abre sección y enfoca campo

- **WHEN** aparece un error de validación local o del servidor para un campo de una sección
- **THEN** la sección correspondiente se abre y el primer campo inválido recibe el foco

### Requirement: Guardia de navegación de la ficha

La guardia SHALL interceptar atrás, adelante, enlaces, cambio de caso y pestañas con un diálogo
único por destino, sin duplicar ni truncar el historial al cancelar repetidamente. La recarga o
cierre SHALL advertir con `beforeunload`.

#### Scenario: Cancelación reiterada de atrás

- **WHEN** el médico pulsa atrás dos veces con borrador y elige «Seguir editando» en ambas
- **THEN** permanece en el caso actual, el borrador sigue intacto y no se acumulan entradas ni destinos

#### Scenario: Confirmar atrás o adelante conserva el historial

- **WHEN** el médico confirma «Guardar y continuar» o «Descartar cambios» tras interceptar atrás o adelante
- **THEN** la navegación recorre la entrada existente del historial
- **AND** no se insertan entradas duplicadas ni se truncan las entradas hacia adelante

### Requirement: Reconciliación de guardados de la ficha

La reconciliación SHALL comparar decimales por valor normalizado, nulos, booleanos y listas sin
orden. Un conflicto concurrente o reconciliación no coincidente SHALL actualizar el estado observado
sin sobrescribir ni perder el borrador.

#### Scenario: Decimal normalizado por el servidor

- **WHEN** un PATCH incierto ingresó `2.3` y la lectura de reconciliación devuelve `2.300`
- **THEN** el guardado se confirma como aplicado sin error incierto

### Requirement: Consentimiento incierto entre aperturas

Un alta de consentimiento con respuesta incierta SHALL conservar el bloqueo de reintento al cerrar
y reabrir el diálogo hasta una reconciliación explícita del listado. Si el consentimiento aparece
en la lista actualizada, SHALL tratarse como registrado; si no, solo después de actualizar la lista
podrá habilitarse un reintento explícito.

#### Scenario: Cerrar y reabrir tras incertidumbre

- **WHEN** el POST de consentimiento pierde la respuesta, el médico cierra y reabre el diálogo
- **THEN** ve la advertencia de registro incierto y no puede enviar un segundo POST ciego
- **AND** tras actualizar el estado se reconcilia con la lista antes de permitir reintento

### Requirement: Cierre y reapertura concurrentes verificadas

Cerrar o reabrir la ficha SHALL enviar la versión conocida como `version_esperada`. Si la versión no
coincide, el servidor SHALL responder 409 `version_conflict` sin cambiar el estado; la UI SHALL
recargar el estado, conservar el borrador y no declarar la acción. La acción NO SHALL ofrecerse con
estado no verificado y el cierre con cambios pendientes SHALL exigir decisión explícita.

#### Scenario: Otra sesión modifica antes de cerrar

- **WHEN** dos sesiones tienen la ficha abierta y la segunda intenta cerrar con versión obsoleta
- **THEN** el servidor responde 409 y la ficha permanece abierta y la UI actualiza el estado

#### Scenario: Cierre y reapertura invalidan tokens anteriores

- **WHEN** una sesión observó la ficha abierta con un token y otra sesión la cierra y la reabre
- **THEN** el token anterior queda obsoleto y un cierre posterior con ese token responde 409

### Requirement: TI-RADS bloqueado y propuesta versionada

El cálculo vigente NO SHALL modificarse ni presentarse como validado clínicamente mientras P03-B19
esté bloqueado. Un PATCH de campos no TI-RADS NO SHALL recalcular el puntaje guardado de una ficha
existente. Se SHALL mantener una propuesta versionada inactiva basada en el protocolo, con pruebas
exhaustivas de combinaciones y medidas de protección de históricos.

#### Scenario: Edición parcial no TI-RADS

- **WHEN** se guarda un cambio de TSH en una ficha existente con `tirads_puntaje` guardado
- **THEN** el puntaje guardado permanece sin recalcular

 #### Scenario: Combinaciones de focalidad de la propuesta

 - **WHEN** se evalúa la propuesta v2 con cualquier subconjunto válido de focos ecogénicos
 - **THEN** macrocalcificaciones aporta 1, periféricas 2 y puntiformes 3 sumando las aplicables
 - **AND** el cálculo vigente sigue respondiendo exactamente como antes

#### Scenario: Consumidores comunican el estado pendiente

- **WHEN** se consulta una versión histórica con `tirads_puntaje` o un informe de un caso con puntaje TI-RADS guardado
- **THEN** el detalle de la versión y el PDF comunican que la regla vigente está pendiente de validación clínica (P03-B19)
- **AND** el informe no recalcula ni presenta el puntaje como validado clínicamente

### Requirement: Estado único en tarjetas de ecografía

Cada tarjeta de ecografía SHALL mostrar una sola insignia para el mismo estado. Cuando el resultado
está disponible, la insignia de revisión SHALL aparecer una vez; si el nuevo análisis falla, SHALL
conservarse la información del resultado anterior sin duplicar el estado.

#### Scenario: Resultado con revisión disponible

- **WHEN** una ecografía tiene resultado en estado «Resultado disponible»
- **THEN** la tarjeta muestra ese estado una sola vez y conserva «Resultado del modelo»
