# espacio-trabajo-caso Delta

## ADDED Requirements

### Requirement: Espacio de trabajo del caso

CasoPage SHALL presentar breadcrumb, encabezado, banda de resumen y pestañas de Ecografías,
Resultados, Consentimientos, Ficha clínica y Cronología. La pestaña seleccionada SHALL conservarse
en la consulta con validación y valor predeterminado seguro. Las operaciones de subida e inferencia
SHALL vivir en un coordinador estable fuera de las pestañas.

#### Scenario: Cambio de pestaña

- **WHEN** la persona cambia de pestaña
- **THEN** el caso y sus operaciones se conservan
- **AND** no se repiten las cuatro consultas iniciales

#### Scenario: Cambio de caso

- **WHEN** cambia el identificador del caso
- **THEN** el espacio se reinicia y no muestra datos del caso anterior
- **AND** las respuestas antiguas se descartan

### Requirement: Recursos independientes y consentimiento verificable

Caso, ecografías, resultados y consentimientos SHALL cargarse y fallar de forma independiente. Un
error de resultados no SHALL impedir las ecografías y un error de consentimientos SHALL mostrarse
como «sin verificar», nunca como ausencia. Mientras no exista un listado válido con consentimiento
vigente de atención de salud, SHALL impedirse iniciar análisis.

#### Scenario: Consentimiento de otra finalidad

- **WHEN** solo existe un consentimiento vigente de investigación
- **THEN** la banda indica que no está vigente para atención
- **AND** los botones de análisis permanecen deshabilitados

### Requirement: Registro y revocación de consentimientos

El registro SHALL validar finalidad y versión de texto con el contrato, conservar valores ante
errores y bloquear cierres y envíos duplicados. La revocación SHALL pedir confirmación, mostrar
finalidad, versión y fecha, y actualizar el estado real sin cancelar trabajos ya encolados.

#### Scenario: Revocación de atención de salud

- **WHEN** se confirma la revocación de un consentimiento de atención de salud
- **THEN** se actualiza el listado y se avisa que no podrán iniciarse nuevas inferencias si no
  queda otro consentimiento vigente de esa finalidad

### Requirement: Ficha, historial y cronología

La ficha SHALL distinguir no registrada, abierta, cerrada y no disponible; el historial SHALL usar
filas compactas e inspector de solo lectura con valores nulos, vacíos y ausentes diferenciados. La
cronología SHALL usar una sola línea de hitos con icono, fecha segura y actor, en el orden de la
API.

#### Scenario: Cierre fallido

- **WHEN** falla el cierre o la reapertura
- **THEN** el diálogo permanece abierto con el error
- **AND** el estado anterior no se presenta como confirmado

### Requirement: Seguimiento sin solapamiento

El seguimiento SHALL usar consultas secuenciales cada 3 s, sin dos peticiones simultáneas, y SHALL
descartar respuestas de otro caso. Un fallo de consulta SHALL distinguirse de un trabajo fallido y
no SHALL reencolar automáticamente.

#### Scenario: Respuesta lenta

- **WHEN** una consulta tarda más de 3 s
- **THEN** no se inicia otra consulta hasta que la anterior responda
