## ADDED Requirements

### Requirement: Controles directos y herramientas aplicables
El visor SHALL ofrecer controles directos para Original, Superposición y Hallazgos, mostrar solo herramientas aplicables y permitir opacidad de Superposición entre 0 y 100 %.

#### Scenario: Opacidad extrema
- **WHEN** el médico lleva el control de opacidad a 0 % o 100 %
- **THEN** la superposición refleja el valor seleccionado sin degradar de forma indebida la imagen original
- **AND** el valor accesible anuncia 0 % o 100 %

#### Scenario: Vista no disponible
- **WHEN** falta la geometría o el archivo de una representación
- **THEN** esa vista no se ofrece como acción disponible y se explica el motivo

### Requirement: Conservación de encuadre y navegación de ecografías
El visor SHALL conservar zoom y desplazamiento al alternar vistas compatibles, restablecer el encuadre al cambiar de ecografía y permitir llegar a cualquier miniatura con controles de saltos 1/3/10/20/30.

#### Scenario: Caso con 30 ecografías
- **WHEN** un caso tiene 30 ecografías
- **THEN** los controles permiten llegar a la primera y a la trigésima, la miniatura activa queda visible y no hay overflow horizontal del documento

### Requirement: Pantalla completa nativa
El visor SHALL ofrecer pantalla completa nativa cuando el navegador la soporte y degradar a la vista ampliada cuando no esté disponible.

#### Scenario: Entorno sin Fullscreen API
- **WHEN** `requestFullscreen` no está disponible
- **THEN** el médico conserva la acción de ampliar visor y no se muestra un control inoperante
