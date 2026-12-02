# Spec Delta

## MODIFIED Requirements

### Requirement: Contexto activo único

La barra lateral SHALL mostrar el área de trabajo activa bajo el wordmark y SHALL ofrecer el cambio de área desde un control de perfil compacto. El pie SHALL conservar nombre, iniciales y rol activo. El rol visible bajo la marca SHALL ser texto secundario discreto y no SHALL duplicarse como etiqueta o insignia adicional.

#### Scenario: Barra lateral con varias áreas disponibles

- **WHEN** una cuenta con más de un rol abre la aplicación
- **THEN** el rol activo aparece bajo el wordmark en texto secundario
- **AND** el pie de la barra muestra una fila con nombre, iniciales y rol activo
- **AND** no existe una insignia de rol adicional en la barra

#### Scenario: Cambio de área

- **WHEN** el usuario abre el control de perfil y elige otra área
- **THEN** la aplicación llama a `POST /auth/rol-activo` y navega al inicio del área elegida
- **AND** el panel se cierra y el control muestra el área nueva

### Requirement: Densidad y navegación

La barra lateral SHALL medir 232 px en escritorio, usar fondo `surface-sidebar` y borde derecho de 1 px. Los ítems de navegación SHALL medir al menos 34 px de alto, usar iconos de 16 px, texto de 14 px y separación de 2 px entre filas, y SHALL exponer el estado activo también a tecnologías de asistencia. Los títulos de grupo SHALL mostrarse como texto secundario de 12 px con peso 500, sin fondo ni iconos.

#### Scenario: Elemento activo

- **WHEN** el usuario está en una ruta del menú
- **THEN** el enlace activo tiene `aria-current="page"`, fondo `selection` y texto `selection-foreground`
- **AND** los demás enlaces no lo tienen
- **AND** el foco por teclado dibuja un anillo de 2 px

#### Scenario: Navegación agrupada por rol

- **WHEN** el usuario abre la barra lateral con rol administrador
- **THEN** ve Tablero como primer enlace y los grupos «Acceso y organización», «Sistema» y «Cumplimiento»
- **AND** con rol médico ve «Gestión clínica» y «Apoyo de IA»
- **AND** con rol investigador ve «Datos», «Evaluación» y «Resultados»

#### Scenario: Sidebar de escritorio

- **WHEN** la ventana mide 1024 px o más
- **THEN** la barra lateral ocupa 232 px y su navegación tiene scroll vertical independiente
- **AND** el pie de perfil permanece visible o accesible mediante ese scroll

## ADDED Requirements

### Requirement: Entrada del área administrativa

La ruta raíz del área administrativa SHALL abrir el tablero y SHALL conservar la URL canónica `/administrador/tablero`.

#### Scenario: Acceso a `/administrador`

- **WHEN** un administrador con sesión activa abre `/administrador`
- **THEN** la aplicación redirige a `/administrador/tablero`
- **AND** el tablero queda marcado como enlace activo en la barra lateral
