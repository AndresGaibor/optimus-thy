## ADDED Requirements

### Requirement: Validación explícita de coherencia
El sistema SHALL evaluar cada inferencia clínica antes de presentarla y SHALL mostrar un aviso explícito cuando existan datos incompletos, inválidos o contradictorios, sin recalcular clasificaciones, sin inventar valores y conservando los datos originales para trazabilidad.

#### Scenario: Clase contradice probabilidades del nódulo
- **WHEN** un nódulo declara clase benigna con probabilidad benigna 0 y maligna 1
- **THEN** la interfaz muestra un aviso de datos contradictorios e indica el nódulo y los valores originales
- **AND** no modifica la clase ni las probabilidades mostradas

#### Scenario: Datos incompletos o fuera de rango
- **WHEN** faltan confianza, clase, probabilidades, dimensiones o caja, o una probabilidad está fuera de [0,1]
- **THEN** la interfaz muestra qué datos están incompletos o fuera de rango con su valor original cuando existe
- **AND** las secciones de resultado y detalles técnicos siguen siendo legibles

#### Scenario: Divergencia válida global y nódulo
- **WHEN** el resultado global es maligno y coexiste un nódulo benigno con probabilidades coherentes
- **THEN** el sistema no marca contradicción por esa diferencia de clases

### Requirement: Identificadores clínicos completos
El sistema SHALL mostrar sin truncar los identificadores clínicos esenciales de caso, imagen e inferencia, y SHALL ofrecer copia completa donde corresponda.

#### Scenario: Selector de caso o análisis en viewport estrecho
- **WHEN** el médico consulta un caso con código largo en 1366×768, 1440×900 o zoom 125 %
- **THEN** el caso y el análisis activos son legibles o recuperables de forma inmediata y accesible sin recorte silencioso
