# ficha-clinica Specification

## Purpose

Define el comportamiento de la ficha clínica del caso: qué variables clínicas y demográficas se registran, cómo se validan y derivan en el servidor, cómo se versionan y cómo se editan y consultan en la interfaz real.

## Requirements

### Requirement: Registro de variables clínicas y demográficas

La ficha del caso SHALL almacenar y devolver, de forma opcional, la edad al incluirse, el sexo, el antecedente familiar de cáncer tiroideo, el TSH basal, la composición, ecogenicidad, forma y márgenes del nódulo, los focos ecogénicos, el puntaje y la categoría ACR TI-RADS, la categoría Bethesda, el resultado histopatológico y el estado de malignidad. La actualización SHALL ser parcial: solo se modifican los campos enviados y cada cambio genera una versión con su snapshot.

#### Scenario: Guardar y recuperar todas las variables

- **WHEN** se guarda una ficha con sexo, antecedente familiar, las cinco características ecográficas, Bethesda, histopatología y estado de malignidad, y luego se consulta la ficha del caso
- **THEN** la respuesta contiene todos esos valores con los mismos valores guardados

#### Scenario: Actualización parcial por secciones

- **WHEN** una ficha con TSH, tamaño de nódulo y categoría TI-RADS recibe una actualización que solo cambia el TSH
- **THEN** el tamaño de nódulo y la categoría TI-RADS conservan sus valores y la respuesta incluye una versión nueva

### Requirement: Edad al incluirse derivada

El servidor SHALL calcular la edad en años cumplidos a partir de la fecha de nacimiento del paciente y de la fecha de inclusión del caso, y SHALL presentarla como variable de solo lectura. El cliente SHALL NOT poder fijar la edad.

#### Scenario: Edad calculada a la fecha del caso

- **WHEN** se guarda la ficha de un paciente con fecha de nacimiento conocida en un caso creado después
- **THEN** la respuesta devuelve la edad cumplida a la fecha de creación del caso

#### Scenario: Edad no manipulable desde el cliente

- **WHEN** se envía una actualización que incluye un valor de edad en el cuerpo de la petición
- **THEN** la petición se rechaza con 422 porque la edad no es un campo editable

#### Scenario: Edad indeterminada

- **WHEN** se guarda la ficha de un paciente sin fecha de nacimiento registrada
- **THEN** la edad se devuelve como nula y el guardado se completa sin error

### Requirement: Puntaje ACR TI-RADS calculado

El servidor SHALL calcular el puntaje ACR TI-RADS sumando los puntos de composición, ecogenicidad, forma y márgenes, y usando el mayor valor entre los focos ecogénicos presentes. El puntaje SHALL quedar nulo si falta cualquiera de las cinco características.

#### Scenario: Puntaje con las cinco características

- **WHEN** se guarda una ficha con nódulo mixto, hipoecoico, más ancho que alto, márgenes lobulados y macrocalcificaciones
- **THEN** el puntaje ACR TI-RADS devuelto es 7

#### Scenario: Recalculo al cambiar una característica

- **WHEN** una ficha con puntaje ACR TI-RADS 7 cambia la composición a sólido y se guarda
- **THEN** el puntaje devuelto es 8 y el snapshot de la versión nueva lo refleja

#### Scenario: Puntaje nulo con una característica faltante

- **WHEN** se guarda una ficha con solo la composición del nódulo registrada
- **THEN** el puntaje ACR TI-RADS se devuelve como nulo

### Requirement: Focos ecogénicos múltiples

La ficha SHALL admitir más de un foco ecogénico simultáneo y SHALL registrar la lista de hallazgos. «Ninguno» SHALL ser un valor válido y SHALL NOT combinarse con otros hallazgos.

#### Scenario: Varios focos coexistentes

- **WHEN** se guarda una ficha con macrocalcificaciones y focos puntiformes
- **THEN** la lista de focos conserva ambos hallazgos y el puntaje usa el mayor valor de focos

#### Scenario: Foco no admisible

- **WHEN** se guarda una ficha con un foco ecogénico fuera de la lista admitida
- **THEN** la API responde 422 con un mensaje que nombra el campo y los valores admitidos

#### Scenario: Ninguno combinado con otro hallazgo

- **WHEN** se guarda una ficha con los focos «ninguno» y «puntiformes»
- **THEN** la API responde 422 con un mensaje que nombra el campo de focos ecogénicos

### Requirement: Categorías cerradas validadas

El sexo, la composición, la ecogenicidad, la forma, los márgenes, el resultado histopatológico y el estado de malignidad SHALL pertenecer a una lista cerrada de valores. La categoría ACR TI-RADS SHALL tomar valores TR1 a TR5 y la categoría Bethesda SHALL tomar valores I a VI.

#### Scenario: Valor fuera de la lista admitida

- **WHEN** se guarda una ficha con un sexo no admitido
- **THEN** la API responde 422 con un mensaje que nombra el campo y los valores admitidos

### Requirement: Estado de malignidad con referencia diagnóstica

El estado de malignidad SHALL aceptarse solo con información diagnóstica de referencia suficiente: Bethesda II o histopatología benigna para «benigno», y Bethesda V, Bethesda VI o histopatología maligna para «maligno». Un resultado histopatológico «no concluyente» SHALL NOT habilitar ningún estado. Si ambas referencias existen y se contradicen, el guardado SHALL rechazarse.

#### Scenario: Estado benigno con referencia suficiente

- **WHEN** se guarda una ficha con Bethesda II y estado de malignidad «benigno»
- **THEN** el guardado se completa y la ficha devuelve el estado «benigno»

#### Scenario: Estado maligno sin referencia suficiente

- **WHEN** se guarda una ficha sin Bethesda ni histopatología con estado de malignidad «maligno»
- **THEN** la API responde 422 con un mensaje que explica la referencia requerida

#### Scenario: Referencias contradictorias

- **WHEN** se guarda una ficha con Bethesda II e histopatología maligna
- **THEN** la API responde 422 con un mensaje de referencias diagnósticas contradictorias

### Requirement: Snapshot versionado con las variables nuevas

Cada versión de la ficha SHALL conservar en su snapshot los valores de las variables clínicas y demográficas, y el historial SHALL mostrar su etiqueta legible y su valor.

#### Scenario: Snapshot con lista y booleano

- **WHEN** se guarda una ficha con antecedente familiar verdadero y dos focos ecogénicos
- **THEN** el snapshot de la versión contiene ambos valores en forma legible y el historial los muestra etiquetados

### Requirement: Contrato de ficha publicado

La API de ficha SHALL publicar en su contrato OpenAPI el esquema de los valores de la ficha y el del estado de la ficha con sus valores.

#### Scenario: Esquemas publicados

- **WHEN** se exporta el contrato OpenAPI
- **THEN** contiene el esquema de los valores de la ficha y el estado de la ficha incluye el campo `ficha`

### Requirement: Edición en la interfaz real

La pestaña «Ficha» del caso SHALL permitir registrar y corregir las variables clínicas y demográficas contra la API, SHALL mostrar la edad y el puntaje ACR en solo lectura y SHALL impedir la edición mientras la ficha esté cerrada.

#### Scenario: Guardado desde el formulario

- **WHEN** el especialista completa las variables y guarda desde la pestaña «Ficha»
- **THEN** la ficha se actualiza, se anuncia la versión creada y el historial la muestra

#### Scenario: Error de validación del servidor

- **WHEN** el guardado devuelve 422 por una categoría no admitida o por referencias contradictorias
- **THEN** la interfaz muestra el mensaje del servidor sin borrar lo escrito

#### Scenario: Ficha cerrada

- **WHEN** la ficha está cerrada
- **THEN** el formulario aparece deshabilitado y la interfaz invita a reabrirla antes de editar
