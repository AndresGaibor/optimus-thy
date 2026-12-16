# decisiones-medicas Delta

## ADDED Requirements

### Requirement: Corrección clínica en contrato y experiencia

La API y la interfaz SHALL exigir `resultado_corregido` distinto del resultado de IA cuando la
decisión es `corrige`, omitirlo en `acepta` y `descarta` y conservarlo en lectura y exportación.
La selección inicial NO SHALL preseleccionar una categoría.

#### Scenario: Corregir con campo requerido

- **WHEN** el médico elige «Corrijo la clasificación» con resultado original maligno
- **THEN** el campo ofrece solo clases admitidas distintas de maligno y envía `resultado_corregido`
- **AND** la confirmación muestra decisión, original, corregido, observaciones y aviso de irremplazabilidad

#### Scenario: Cambiar a acepta limpia la corrección

- **WHEN** el médico elige una corrección y luego cambia a «Estoy de acuerdo con la clasificación»
- **THEN** el campo de corrección se limpia y no se envía `resultado_corregido`

### Requirement: Contexto exacto y manejo de errores de la conclusión

El diálogo SHALL mostrar paciente, caso, ecografía y análisis sin UUID permanentes, bloquear
escritura si no verifica el contexto y conservar el borrador ante 422 o respuesta perdida. Ante
401, 403 o 404 NO SHALL reenviar; los 409 SHALL distinguir consentimiento ausente de decisión
existente. Cambiar de inferencia SHALL reiniciar el estado y volver a editar conservará el borrador.

#### Scenario: Respuesta perdida con decisión existente

- **WHEN** el POST pierde la respuesta y la consulta posterior devuelve una decisión de otro usuario
- **THEN** la interfaz muestra la conclusión existente como conflicto sin atribuirla al usuario actual ni reenviar automáticamente

#### Scenario: Contexto exacto del paciente y caso

- **WHEN** el médico abre la conclusión desde Resultados del caso
- **THEN** el diálogo conserva el código de paciente, caso, referencia de ecografía y análisis

### Requirement: Rol efectivo y auditoría sin nota clínica

Al registrar una decisión nueva el sistema SHALL guardar el nombre del rol activo en la columna
aditiva `rol_efectivo`. Los registros históricos con valor nulo SHALL mostrarse sin inventar un rol.
La auditoría SHALL registrar inferencia y sentido de la decisión sin observaciones clínicas.

#### Scenario: Cambio posterior de rol no altera autoría

- **WHEN** un usuario registra una conclusión y después cambia de rol
- **THEN** la respuesta y las consultas posteriores conservan el rol efectivo registrado originalmente

#### Scenario: Lectura separada de escritura

- **WHEN** un usuario tiene `inferencia.leer` pero no `inferencia.ejecutar`
- **THEN** puede consultar una conclusión existente y no puede registrar una nueva
