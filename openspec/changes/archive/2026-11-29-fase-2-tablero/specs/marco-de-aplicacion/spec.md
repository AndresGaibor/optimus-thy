# Specification: marco de aplicación

## ADDED Requirements

### Requirement: navegación agrupada

La navegación SHALL agrupar los enlaces por rol con los títulos y el orden aprobados, manteniendo rutas, iconos y `homePathFor`.

#### Scenario: administrador
- **GIVEN** el rol administrador
- **WHEN** se abre la barra lateral
- **THEN** aparecen Tablero independiente, Organización (Usuarios, Instituciones, Roles y permisos), Sistema (Modelos de IA, Correo) y Cumplimiento (Auditoría, Derechos)

### Requirement: marca y rol unificados

La marca SHALL mostrar símbolo de 32 px y una columna con wordmark de 14/600 y rol de 12/400 separados por 2 px; no SHALL existir un bloque de rol separado con padding izquierdo.

#### Scenario: escritorio y móvil
- **GIVEN** cualquier rol
- **WHEN** se renderiza la marca
- **THEN** símbolo y texto quedan centrados verticalmente y la composición es la misma en escritorio y cajón móvil

### Requirement: menú de perfil

El disparador SHALL medir al menos 52 px. Con más de un rol SHALL mostrar «Área de trabajo»; con un solo rol SHALL omitir el selector y la opción redundante, conservando «Cerrar sesión».

#### Scenario: un solo rol
- **GIVEN** una cuenta con un único rol
- **WHEN** se abre el perfil
- **THEN** no aparece el selector de área ni la opción del rol actual
