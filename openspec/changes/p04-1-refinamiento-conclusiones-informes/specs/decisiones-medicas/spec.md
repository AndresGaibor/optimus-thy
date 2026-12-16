# decisiones-medicas Delta

## ADDED Requirements

### Requirement: Diálogo compacto con contexto y detalles técnicos expandibles

El diálogo de conclusión SHALL mostrar paciente, caso, ecografía y análisis; SHALL conservar
tamaños de fuente y objetivos interactivos accesibles, incluido el pie visible a 1366×768. La
puntuación global, la fecha del análisis y el modelo SHALL ubicarse en detalles técnicos
expandibles. Los mensajes sobre conservar la predicción original NO SHALL repetirse.

#### Scenario: Formulario a 1366×768

- **WHEN** el médico abre el formulario de conclusión en 1366×768
- **THEN** el diálogo y su pie de acciones son visibles sin desbordamiento horizontal ni vertical

#### Scenario: Conservación del borrador

- **WHEN** el médico vuelve a editar desde la confirmación
- **THEN** categoría, clasificación corregida y observaciones se conservan

### Requirement: Reconciliación incierta con identidad del autor

Al reconciliar una respuesta incierta, la interfaz SHALL atribuir la conclusión al usuario solo
si `autor.id` coincide con la identidad esperada del usuario actual. Una conclusión de otro
profesional con igual contenido SHALL presentarse como conflicto ajeno sin reenviarla ni anunciar
guardado propio.

#### Scenario: Conclusión ajena de igual contenido

- **WHEN** el POST pierde la respuesta y la consulta devuelve una conclusión de otro autor con la misma categoría, corrección y observaciones
- **THEN** el diálogo muestra conflicto de conclusión existente
- **AND** no muestra el aviso de conclusión registrada por el usuario actual

#### Scenario: Conclusión propia reconciliada

- **WHEN** la consulta devuelve una conclusión del usuario actual que coincide con el borrador
- **THEN** la interfaz confirma el registro propio sin marcarlo como conflicto
