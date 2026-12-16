## ADDED Requirements

### Requirement: Espacio de revisión compartido
Resultados del caso y Análisis de IA SHALL compartir los componentes de visor, resultado, inspector y conclusión, manteniendo compatibles las rutas y enlaces existentes.

#### Scenario: Apertura desde cualquiera de las dos rutas
- **WHEN** el médico abre un resultado desde `/medico/casos/:id?tab=resultados` o desde `/medico/pacientes/:id/inferencia`
- **THEN** ambas vistas muestran las mismas acciones clínicas críticas y seleccionan ecografía, análisis, nódulo y conclusión de forma coherente
- **AND** los enlaces existentes continúan funcionando

### Requirement: Composición adaptable al zoom
El sistema SHALL mantener resultado y conclusión alcanzables sin scroll horizontal accidental en 1366×768, 1440×900, 1920×1080 y zoom 125 %.

#### Scenario: Zoom del navegador al 125 %
- **WHEN** el viewport CSS es 1152×720
- **THEN** el resultado y la acción principal de conclusión están disponibles sin desplazamiento horizontal
- **AND** no se oculta contenido clínico con overflow oculto indiscriminado

### Requirement: Detalles técnicos no desplazan la acción principal
El sistema SHALL presentar los detalles técnicos sin desplazar la acción principal de conclusión.

#### Scenario: Abrir detalles técnicos
- **WHEN** el médico abre detalles técnicos de una inferencia
- **THEN** el contenido técnico completo es accesible con teclado y los IDs completos son copiables
- **AND** la posición de la acción principal de conclusión no cambia
