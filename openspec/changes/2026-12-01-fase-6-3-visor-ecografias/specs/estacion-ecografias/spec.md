# estacion-ecografias Delta

## ADDED Requirements

### Requirement: Galería y visor único

La galería SHALL mostrar cada ecografía real en una tarjeta con miniatura 4:3, fondo oscuro,
posición de navegación, formato, dimensiones, fecha y acciones. La miniatura SHALL ser un botón y
no SHALL anidar botones. La galería SHALL montar un único visor, seleccionado por `imagen.id`, y el
foco SHALL volver al disparador correspondiente al cerrar.

#### Scenario: Apertura desde una tarjeta

- **WHEN** se activa la miniatura o Abrir visor de la tercera ecografía
- **THEN** el visor muestra exactamente esa imagen
- **AND** no se crea un diálogo por tarjeta

#### Scenario: La imagen seleccionada desaparece

- **WHEN** el listado se actualiza y el id seleccionado ya no está
- **THEN** el visor selecciona una imagen válida o se cierra
- **AND** se informa de que la selección anterior ya no está disponible

### Requirement: Estación de visualización a pantalla completa

El visor SHALL ocupar el viewport, sin padding exterior ni radio, con encabezado, barra de
herramientas, área central y barra de estado. SHALL ser oscuro en tema claro y oscuro, con
variables locales y sin alterar el tema global.

#### Scenario: Escritorio amplio

- **WHEN** el visor se abre en escritorio
- **THEN** las miniaturas, el lienzo y el inspector conviven en regiones con scroll propio
- **AND** la imagen conserva su relación de aspecto sin recortes

#### Scenario: Móvil

- **WHEN** el visor se abre en 390 × 844
- **THEN** el lienzo conserva prioridad, las miniaturas pasan a una franja horizontal y Ajustes
  despliega el inspector sin ocultar permanentemente la funcionalidad

### Requirement: Presentación de la imagen

El visor SHALL mantener zoom relativo 0.5–2 en pasos de 0.25, pan, brillo y contraste 50–150 % en
pasos de 5, y SHALL reiniciar los valores al cambiar de imagen. Ajustar a ventana SHALL conservar
brillo y contraste; Restablecer SHALL volver todo a 100.

#### Scenario: Cambio de imagen

- **WHEN** se navega a otra ecografía
- **THEN** zoom y pan vuelven a 1 y 0
- **AND** brillo y contraste vuelven a 100

### Requirement: Carga, error y URL firmada

El visor SHALL usar la imagen visible para `onLoad` y `onError`, sin una segunda imagen oculta. Al
fallar SHALL mostrar el error y Reintentar; el reintento SHALL pedir al coordinador que refresque
el listado para obtener una URL vigente, conservar el id seleccionado y no añadir parámetros.

#### Scenario: URL vencida

- **WHEN** la imagen falla y el coordinador devuelve una URL nueva
- **THEN** el visor carga la imagen nueva y conserva la selección
- **AND** un segundo fallo no genera reintentos automáticos

### Requirement: Subida protegida

La subida SHALL aceptar múltiples PNG/JPEG, mostrar archivos rechazados y sus motivos, permitir
quitarlos antes de enviar y conservar los fallidos para reintento. Una guardia síncrona SHALL
impedir envíos duplicados y bloquear cierre, añadido, retiro o cancelación durante la operación.
El progreso SHALL expresarse como archivos guardados de archivos válidos, no como bytes.

#### Scenario: Subida parcial

- **WHEN** un archivo se guarda y otro falla
- **THEN** el diálogo permanece abierto con ambos estados
- **AND** Reintentar solo reenvía el fallido

#### Scenario: Reconciliación incierta

- **WHEN** los archivos se guardaron pero el listado no pudo refrescarse
- **THEN** se informa de la incertidumbre y no se anuncia la galería actualizada

### Requirement: Seguimiento incierto

Si falla la consulta de un trabajo, el seguimiento SHALL conservar trabajo e imagen, representar el
estado como no confirmado, bloquear otra inferencia y ofrecer Reintentar consulta del mismo
trabajo, sin volver a encolar. Una respuesta de encolado posterior al desmontaje no SHALL iniciar
el seguimiento.

#### Scenario: Consulta fallida

- **WHEN** consultarTrabajo falla
- **THEN** el estado no se confirma, la imagen sigue bloqueada y se ofrece reintentar la consulta

#### Scenario: Desmontaje durante el encolado

- **WHEN** la respuesta de encolar llega después de desmontar el coordinador
- **THEN** no se inicia ningún temporizador ni se consulta el trabajo
