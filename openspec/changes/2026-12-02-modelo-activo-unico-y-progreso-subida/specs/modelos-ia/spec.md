# Specification: modelos-ia (delta)

## MODIFIED Requirements

### Requirement: Una sola versión activa

El sistema SHALL mantener una sola versión activa de los pesos y SHALL NOT permitir que dos
versiones queden activas a la vez. La base de datos SHALL rechazar cualquier estado con dos
versiones activas.

#### Scenario: Activación

- **WHEN** el administrador activa una versión registrada
- **THEN** esa versión queda activa y las demás se desactivan
- **AND** el servicio de IA recarga los pesos desde el volumen compartido

#### Scenario: Recarga fallida

- **WHEN** el servicio de IA no puede cargar los pesos activos
- **THEN** responde con el motivo y el sistema lo informa al administrador
- **AND** no se inventa una inferencia

#### Scenario: Estado heredado con dos versiones activas

- **WHEN** la base de datos conserva dos versiones activas de una versión anterior del sistema
- **THEN** la migración conserva activa la versión más reciente y desactiva la otra
- **AND** el sistema vuelve a admitir activar cualquier versión registrada

#### Scenario: Intento de dejar dos versiones activas

- **WHEN** una escritura deja dos versiones con `activo` en `true`
- **THEN** la base de datos rechaza la escritura
- **AND** la activación responde con un error de estado y explica que ya hay una versión activa

### Requirement: Carga de pesos por el administrador

El administrador SHALL poder subir un paquete de pesos, y el sistema SHALL verificar su contenido y
su SHA-256 antes de registrarlo como modelo disponible. Mientras el servidor procesa el paquete,
el sistema SHALL publicar el avance del procesamiento.

#### Scenario: Paquete válido

- **WHEN** el administrador sube un paquete con los pesos de la cadena
- **THEN** el sistema verifica los archivos y su SHA-256
- **AND** crea un registro en `modelos_ia` con nombre, versión, huella y ruta

#### Scenario: Paquete inválido

- **WHEN** el paquete no contiene los archivos esperados o el hash no coincide
- **THEN** el sistema rechaza la carga con un motivo y no registra el modelo

#### Scenario: Progreso del procesamiento

- **GIVEN** un paquete cuyo último fragmento ya fue recibido
- **WHEN** el servidor ensambla el ZIP, extrae los tres pesos y registra la versión
- **THEN** el estado consultable de la subida informa la etapa y el porcentaje avanzado
- **AND** el diálogo de subida muestra ese porcentaje real

#### Scenario: Subida desconocida

- **WHEN** se consulta el estado de una subida que el servidor no conoce
- **THEN** el servidor responde que no existe
- **AND** el diálogo conserva la última información conocida y no interrumpe la subida
