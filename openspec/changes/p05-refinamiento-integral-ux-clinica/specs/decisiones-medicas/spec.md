## ADDED Requirements

### Requirement: Escritura de conclusión con permiso explícito
El frontend y el backend SHALL exigir el permiso `inferencia.ejecutar` para registrar conclusiones; la ausencia de sesión o del permiso SHALL comportarse como solo lectura.

#### Scenario: Sesión de solo lectura en workspace
- **WHEN** la sesión no incluye `inferencia.ejecutar`
- **THEN** no existe un botón habilitado para registrar conclusión ni se abre el formulario de escritura
- **AND** se explica que el acceso es de solo lectura y se conserva la lectura autorizada

#### Scenario: Intento directo sin permiso en API
- **WHEN** un usuario sin permiso envía `POST` de decisión médica
- **THEN** el backend responde 403 y no registra la decisión

### Requirement: Panel de conclusión integrado no modal
El médico SHALL poder redactar la conclusión en un panel integrado manteniendo la ecografía interactiva, sin perder contexto ni borrador, con confirmación final explícita y conservando concurrencia, reintentos e idempotencia.

#### Scenario: Interacción con la ecografía durante la redacción
- **WHEN** el médico abre el formulario de conclusión, escribe observaciones y cambia la vista o zoom de la ecografía
- **THEN** el panel no bloquea el visor ni atenúa la página
- **AND** el borrador y la confirmación final se conservan

#### Scenario: Conclusión ya registrada o ajena
- **WHEN** la inferencia ya tiene una conclusión registrada o llega una respuesta concurrente
- **THEN** la interfaz la muestra en lectura sin sobrescribirla y atribuye el autor según contrato y permisos

### Requirement: Roles humanos y estados diferenciados
La interfaz SHALL diferenciar conclusión pendiente, registrada, no disponible y solo lectura, y SHALL humanizar roles internos conocidos sin romper roles futuros.

#### Scenario: Rol interno en conclusión registrada
- **WHEN** el autor registrado tiene rol `doctor`
- **THEN** la interfaz muestra «Médico» y conserva un fallback legible para roles desconocidos
