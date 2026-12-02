# experiencia-autenticacion Delta

## ADDED Requirements

### Requirement: Composición de acceso en dos paneles

La experiencia de acceso SHALL usar dos paneles desde 1024 px: uno editorial con marca,
ilustración y texto, y otro con el formulario. Por debajo de 1024 px SHALL mostrar una sola
columna con la marca sobre el formulario, sin cargar prioritariamente la ilustración. No SHALL
envolver el formulario en una segunda tarjeta ni añadir sombras decorativas.

#### Scenario: Escritorio

- **WHEN** la persona abre el acceso en una ventana de al menos 1024 px
- **THEN** ve el panel editorial y la columna de acceso con ancho máximo de 420 px
- **AND** el formulario mantiene la alineación izquierda

#### Scenario: Móvil

- **WHEN** la persona abre el acceso en una ventana estrecha
- **THEN** la ilustración no se muestra y la marca aparece sobre el formulario
- **AND** el contenido permite desplazamiento vertical sin scroll horizontal

### Requirement: Visibilidad de la contraseña

Los campos de contraseña SHALL ocultar el valor inicialmente y SHALL ofrecer un botón nativo con
nombre accesible «Mostrar contraseña» u «Ocultar contraseña», accesible por teclado, que no envíe
el formulario y conserve el valor.

#### Scenario: Mostrar y ocultar

- **WHEN** la persona pulsa «Mostrar contraseña» y después «Ocultar contraseña»
- **THEN** el campo alterna entre texto y contraseña sin perder el valor
- **AND** el foco y la selección se conservan cuando el navegador lo permite

### Requirement: Inicio de sesión y segundo factor

El inicio de sesión SHALL mostrar «Iniciar sesión», «Introduce tus credenciales para continuar.»,
los campos de correo y contraseña, el enlace de recuperación y el botón «Iniciar sesión» con estado
«Iniciando sesión…». SHALL impedir envíos duplicados de forma síncrona. El segundo factor SHALL
usar un único input, la vigencia informada por el servidor y SHALL ofrecer código de recuperación
y vuelta al inicio de sesión limpiando desafío, código y contraseña.

#### Scenario: Doble envío

- **WHEN** la persona pulsa dos veces el botón antes de recibir respuesta
- **THEN** se envía una sola petición de acceso

#### Scenario: Desafío de segundo factor

- **WHEN** el servidor responde con un desafío
- **THEN** la pantalla muestra «Verifica tu identidad» y un único campo de código
- **AND** las acciones permiten verificar, usar un código de recuperación o volver al login

### Requirement: Recuperación de contraseña

La recuperación SHALL conservar sus props y operaciones, mostrar los títulos y mensajes de cada
estado y asociar los errores de longitud y coincidencia a su campo. El estado enviado SHALL usar
un mensaje neutral; el enlace expirado SHALL permitir solicitar otro; la contraseña nueva SHALL
mantener el mínimo de 12 caracteres.

#### Scenario: Solicitud neutral

- **WHEN** la persona envía un correo exista o no la cuenta
- **THEN** ve «Revisa tu correo» y el mensaje de que solo recibirá un enlace si la cuenta existe

#### Scenario: Enlace caducado

- **WHEN** el token ya no es válido
- **THEN** ve «El enlace ya no es válido» y puede solicitar otro enlace o volver al login

### Requirement: Foco, errores y tema

Cada pantalla SHALL tener un único `h1` visible, etiquetas asociadas, foco visible y errores
anunciados. Al cambiar de etapa, el foco SHALL pasar al título. Los formularios SHALL adaptarse al
tema oscuro mediante tokens y el panel editorial SHALL conservar su fondo claro y su tinta.

#### Scenario: Cambio de etapa

- **WHEN** la recuperación pasa de solicitud a enviada
- **THEN** el título «Revisa tu correo» recibe el foco

#### Scenario: Tema oscuro

- **WHEN** la aplicación usa el tema oscuro
- **THEN** el formulario usa superficies y texto del tema
- **AND** el panel editorial mantiene fondo claro, texto legible e ilustración sin invertir
