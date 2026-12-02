# espacio-inferencia Delta

## ADDED Requirements

### Requirement: Entrada y selección de paciente

La entrada SHALL mostrar un DataPanel de pacientes con código, cantidad de casos y acción
Seleccionar, búsqueda y paginación real de 20 por página. Ningún paciente SHALL seleccionarse
automáticamente. Los pacientes sin casos SHALL mostrarlo y no SHALL permitir abrir su inferencia.

#### Scenario: Paciente sin casos

- **WHEN** el listado incluye un paciente con cero casos
- **THEN** se muestra «Sin casos» y su acción queda deshabilitada

### Requirement: Contexto del paciente y caso

La pantalla SHALL mostrar paciente, select de caso —también con un único caso— y estado real del
consentimiento de atención de salud, con acción Consultar a la pestaña correspondiente del caso.
El consentimiento desconocido SHALL distinguirse de su ausencia.

#### Scenario: Consentimiento sin verificar

- **WHEN** falla la consulta de consentimientos
- **THEN** se muestra «Sin verificar»
- **AND** el análisis permanece bloqueado

### Requirement: Selección de ecografía y preparación

La selección SHALL usar una previsualización principal y miniaturas seleccionables por id. Elegir
una miniatura no SHALL iniciar la inferencia. La preparación SHALL mostrar caso, consentimiento e
imagen con estados Confirmado, Pendiente, No cumplido o No verificable, y una única acción Iniciar
análisis protegida.

#### Scenario: Análisis preparado

- **WHEN** hay caso, consentimiento vigente e imagen seleccionada
- **THEN** Iniciar análisis queda habilitado
- **AND** no existen Analizar por tarjeta ni un selector de modelo

### Requirement: Seguimiento único y estados reales

El espacio SHALL reutilizar el seguimiento del caso con POST de inferencia y GET cada 3000 ms, un
único encolado y ninguna consulta solapada. SHALL mostrar Preparando solicitud, En cola, Analizando,
Completado, Error confirmado y Sin confirmar según la respuesta real. Un fallo de GET SHALL conservar
trabajo e imagen, bloquear otro análisis y ofrecer Reintentar consulta sin POST.

#### Scenario: Respuesta de encolado en proceso

- **WHEN** el POST responde en_proceso
- **THEN** el panel muestra Analizando ecografía y no mantiene En cola

### Requirement: Operaciones y navegación

Mientras exista encolado, trabajo activo, estado incierto o subida, SHALL impedirse cambiar de caso
y iniciar otro análisis, conservando la imagen y el caso de la operación. Las lecturas compatibles,
incluido el visor, SHALL seguir disponibles.

#### Scenario: Intento de cambio de caso

- **WHEN** hay una inferencia activa
- **THEN** el select de caso queda deshabilitado
- **AND** el trabajo no se reasigna a otra imagen

### Requirement: Resultados compactos y renovación

Al completar SHALL recargarse los resultados y ofrecerse acceso a Resultados del caso. Si falla esa
carga SHALL mostrarse «La inferencia terminó, pero no se pudieron cargar sus resultados» con
reintento. La galería y el visor SHALL permanecer montados durante la renovación de URLs; un fallo
SHALL conservar la información anterior marcada como no actualizada.

#### Scenario: URL vencida durante el visor

- **WHEN** se refresca el listado de imágenes con el visor abierto
- **THEN** el visor permanece abierto y conserva la imagen seleccionada
- **AND** un fallo no convierte el listado en vacío

### Requirement: Presentación y subida incierta

El visor SHALL mostrar SHA-256 abreviado con acceso al completo, etiquetas de metadatos en sentence
case y acción de regreso compacta en móvil. La subida SHALL distinguir un rechazo del servidor de una
pérdida de respuesta; esta última no SHALL reintentarse automáticamente ni clasificarse como error
reintentable, y SHALL informar de la incertidumbre.

#### Scenario: Pérdida de respuesta al subir

- **WHEN** se pierde la respuesta después de enviar un archivo
- **THEN** el archivo queda «Sin confirmar»
- **AND** no se reenvía automáticamente
