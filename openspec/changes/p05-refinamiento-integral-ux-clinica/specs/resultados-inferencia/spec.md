## ADDED Requirements

### Requirement: Alertas de coherencia en resultados
La vista de resultados SHALL mostrar alertas explícitas de datos incompletos, inválidos o contradictorios sin ocultar los valores originales.

#### Scenario: Resultado con datos incoherentes
- **WHEN** la inferencia contiene probabilidades fuera de rango o clase contradictoria
- **THEN** el encabezado del resultado muestra un aviso neutral de datos inconsistentes y los detalles técnicos conservan los valores originales

### Requirement: Acciones secundarias agrupadas
Los informes SHALL presentarse como acciones secundarias y las acciones clínicas principales SHALL permanecer visibles.

#### Scenario: Revisión de resultado
- **WHEN** el médico revisa un resultado
- **THEN** las acciones de informe están agrupadas como secundarias y no desplazan la acción principal de conclusión
