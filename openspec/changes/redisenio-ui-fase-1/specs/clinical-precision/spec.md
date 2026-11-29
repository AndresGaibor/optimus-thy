# Spec Delta

## Purpose

Definir los fundamentos visuales e interactivos de una interfaz clínica sobria y densa: paleta semántica, tipografía operativa, marca única, controles base y superficie de datos reutilizable.

## ADDED Requirements

### Requirement: Paleta semántica de precisión clínica

La interfaz SHALL usar los tokens semánticos de Clinical Precision: fondo y superficie blancos, superficie lateral `#FAFBFC`, texto `#18232F`, texto secundario `#526173`, borde `#DCE2E8`, marca y acción primaria `#245D82`, selección `#E7EFF5` y anillo `#245D82` en tema claro. En tema oscuro SHALL usar fondo `#141D26`, superficie `#1A2632`, superficie lateral `#17212B`, texto `#E7EDF3`, texto secundario `#A9B7C5`, borde `#344454`, marca `#8DBBDD`, selección `#263D50` y anillo `#8DBBDD`.

#### Scenario: Tema claro

- **WHEN** la aplicación se muestra con el tema claro
- **THEN** la marca, la acción primaria y el anillo usan `#245D82`
- **AND** el fondo lateral se distingue de la superficie de contenido mediante `surface-sidebar`

#### Scenario: Tema oscuro

- **WHEN** la aplicación se muestra con la clase de tema oscuro
- **THEN** la marca y la acción primaria usan `#8DBBDD` con texto `#14212C`
- **AND** los bordes y superficies mantienen la jerarquía definida

#### Scenario: Tokens de rol y clínicos intactos

- **WHEN** se representa un rol, un estado o una clasificación clínica
- **THEN** los tokens de rol, IA, éxito, advertencia, error, benigno y maligno conservan su significado
- **AND** la marca y la navegación no adoptan el color del rol

### Requirement: Escala tipográfica operativa

La interfaz SHALL usar headline de 1.5 rem con línea de 2 rem y peso 600, title de 1 rem con línea de 1.5 rem y peso 600, body de 0.875 rem con línea de 1.25 rem y peso 400, small de 0.8125 rem con línea de 1.125 rem y peso 400, y caption de 0.75 rem con línea de 1 rem y peso 400. El texto operativo SHALL medir al menos 12 px y SHALL conservar el token display para contextos públicos.

#### Scenario: Texto operativo mínimo

- **WHEN** se muestra información operativa en una pantalla autenticada
- **THEN** ningún texto baja de 12 px
- **AND** las etiquetas de formulario y los metadatos usan los tokens small o caption

#### Scenario: Jerarquía de encabezado

- **WHEN** una pantalla muestra su título y descripción
- **THEN** el título usa headline con peso 600
- **AND** la descripción usa body con color secundario y separación de 4 px

### Requirement: Marca única

La aplicación SHALL renderizar la identidad visual mediante un único componente de marca, con el símbolo tiroideo existente, fondo de marca, radio de 6 px, símbolo de 32×32 px, icono interno de 20×20 px, separación de 8 px y wordmark «OPTIMUS-THY» de 14 px con peso 600. El acceso público SHALL usar la misma marca y no un símbolo distinto por rol.

#### Scenario: Marca en las tres áreas

- **WHEN** un usuario con cualquier rol abre la aplicación
- **THEN** la barra lateral muestra el mismo símbolo y wordmark
- **AND** el rol se comunica con texto, no con un logotipo propio

#### Scenario: Acceso público

- **WHEN** se muestra la pantalla de acceso
- **THEN** el símbolo de marca es el mismo componente que en la barra lateral
- **AND** no se muestra un electrocardiograma como sustituto de la marca

### Requirement: Controles base consistentes

Los controles interactivos SHALL usar altura de 36 px en su tamaño por defecto, 32 px en tamaño pequeño, 44 px en tamaño grande, padding horizontal de 12 px, texto de 14 px, iconos de 16 px, separación de 8 px y radio de control de 0.375 rem. Los estados hover, pressed, deshabilitado, carga y foco SHALL ser visibles y conservar las interfaces públicas existentes.

#### Scenario: Botón primario

- **WHEN** el usuario pasa el puntero o presiona un botón primario
- **THEN** el fondo cambia a `primary-hover` o `primary-pressed`
- **AND** el foco por teclado dibuja un anillo de 2 px

#### Scenario: Campo de formulario

- **WHEN** un campo recibe foco o es inválido
- **THEN** el anillo o el borde de error es visible sin cambiar la altura de 36 px
- **AND** `aria-invalid` y `disabled` conservan su comportamiento

### Requirement: Superficie de datos única

Las pantallas de administración SHALL agrupar filtros, tabla y paginación en una sola superficie con fondo `surface`, borde de 1 px, radio de 8 px y sin sombra. Los filtros SHALL separarse de la tabla con un divisor horizontal y no SHALL envolverse en tarjetas independientes.

#### Scenario: Datos integrados

- **WHEN** la pantalla de Usuarios muestra filtros y resultados
- **THEN** ambos comparten una única superficie visual
- **AND** la zona de filtros conserva 16 px de padding exterior

#### Scenario: Estados de la tabla

- **WHEN** la consulta está cargando, falla o no devuelve resultados
- **THEN** el estado se muestra dentro de la superficie de datos
- **AND** la estructura semántica de tabla se conserva cuando hay filas
