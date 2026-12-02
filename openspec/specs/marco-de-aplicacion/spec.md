# marco-de-aplicacion Specification

## Purpose
Ofrecer una barra lateral autenticada con un único contexto de trabajo visible y un control de perfil compacto y accesible.

## Requirements

### Requirement: Contexto activo único

La barra lateral SHALL mostrar el área de trabajo activa en un solo lugar y SHALL ofrecer el cambio de área desde un control de perfil compacto.

#### Scenario: Barra lateral con varias áreas disponibles

- **WHEN** una cuenta con más de un rol abre la aplicación
- **THEN** el pie de la barra muestra una fila con nombre, iniciales y rol activo
- **AND** el rol no aparece repetido bajo la marca ni en otra etiqueta de la barra

#### Scenario: Cambio de área

- **WHEN** el usuario abre el control de perfil y elige otra área
- **THEN** la aplicación llama a `POST /auth/rol-activo` y navega al inicio del área elegida
- **AND** el panel se cierra y el control muestra el área nueva

### Requirement: Control de perfil accesible

El control de perfil SHALL comportarse como un disclosure accesible: expandido anunciado, cierre con Escape con retorno de foco, opción activa marcada y acciones con nombre comprensible.

#### Scenario: Abrir y cerrar el panel con teclado

- **WHEN** el usuario enfoca el control y pulsa Enter o Espacio
- **THEN** el panel se abre y `aria-expanded` pasa a `true`
- **AND** al pulsar Escape el panel se cierra y el foco vuelve al control

#### Scenario: Área activa en el panel

- **WHEN** el panel está abierto
- **THEN** la opción del área activa está marcada con `aria-pressed="true"`
- **AND** las demás áreas siguen disponibles y visibles

#### Scenario: Cerrar sesión

- **WHEN** el usuario elige «Cerrar sesión» en el panel
- **THEN** la sesión termina por el flujo existente y se navega al inicio de sesión

### Requirement: Densidad y navegación

Los ítems de navegación SHALL medir al menos 44 px de alto, usar iconos de 20 px y texto de 14 px con separación de 4 px, y SHALL exponer el estado activo también a tecnologías de asistencia.

#### Scenario: Elemento activo

- **WHEN** el usuario está en una ruta del menú
- **THEN** el enlace activo tiene `aria-current="page"` y un indicador visual por token
- **AND** los demás enlaces no lo tienen

### Requirement: La interfaz no concede permisos

El cambio de área SHALL limitarse a fijar el rol activo en el servidor; ninguna selección de la interfaz SHALL habilitar acciones por sí sola.

#### Scenario: Intento de acción sin permiso

- **WHEN** el rol activo no tiene el permiso de la ruta solicitada
- **THEN** la API responde 403 y registra el evento de acceso denegado
- **AND** la interfaz muestra el error sin habilitar la acción

### Requirement: Recorridos E2E de roles en integración continua

La integración continua SHALL ejecutar recorridos de navegador para los roles médico e investigador con Chromium y una API simulada, sin depender de backend, base de datos ni servicios externos. El gate final SHALL fallar si cualquiera de esos recorridos falla.

#### Scenario: Recorrido médico

- **WHEN** el job E2E de flujos se ejecuta
- **THEN** autentica al médico, abre la lista y ficha del paciente, ejecuta una inferencia y verifica confianza y el aviso de apoyo a la decisión, nunca diagnóstico definitivo

#### Scenario: Recorrido investigador

- **WHEN** el job E2E de flujos se ejecuta
- **THEN** autentica al investigador y consulta métricas y un dataset desidentificado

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

### Requirement: evidencia integrada de administración

El catálogo SHALL incluir historias integradas de Tablero, Usuarios e Instituciones que rendericen `AppShell` con sesión administrativa y datos sintéticos del arnés MSW. La entrega SHALL conservar capturas de Tablero a 1440×900 y 1366×768, Tablero oscuro, Usuarios con menú abierto, Instituciones a 1366×768 e Instituciones a 390×844.

#### Scenario: ejecución del catálogo

- **GIVEN** el catálogo construido
- **WHEN** se ejecutan las historias integradas
- **THEN** las tres pantallas cargan con la barra lateral y los datos sintéticos
- **AND** no hay violaciones de accesibilidad ni desbordamiento global a 390 px
