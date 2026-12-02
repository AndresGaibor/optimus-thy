# historial-inferencias Delta

## ADDED Requirements

### Requirement: Superficie de datos del historial

La pantalla SHALL usar `DataPanel` para agrupar filtros, tabla y paginación. El título SHALL ser
«Historial de inferencias». NO SHALL añadir estadísticas, tarjetas de resumen ni gráficos de
evolución clínica.

#### Scenario: Historial de un caso

- **WHEN** la ruta es `/medico/casos/:casoId/historial`
- **THEN** se muestra el título y la descripción del caso
- **AND** se conserva «Volver al caso»
- **AND** no se muestran filtros del servidor ni estadísticas

### Requirement: Descripciones por ámbito

La descripción institucional SHALL ser «Consulta el registro de inferencias y las versiones de
modelos utilizadas.». La del caso SHALL ser «Consulta las inferencias registradas para este caso
clínico.».

#### Scenario: Historial institucional

- **WHEN** la ruta es `/medico/historial`
- **THEN** se muestra la descripción institucional

### Requirement: Filtros del historial institucional

Los filtros SHALL ser únicamente Paciente, Desde, Hasta y Clase. Paciente SHALL resolverse con
`SelectorPacienteFiltro` y búsqueda paginada, mostrando solo códigos internos. NO SHALL añadirse
filtros de modelo o versión porque `GET /resultados` no los admite.

#### Scenario: Paciente fuera de la página visible

- **WHEN** el usuario elige un paciente y luego busca otro código en el selector
- **THEN** el filtro conserva el paciente elegido hasta que se cambie o se quite

### Requirement: Validación del rango de fechas

Si Desde es posterior a Hasta, SHALL mostrarse un error junto a los campos y NO SHALL ejecutarse la
consulta. Las filas de la consulta anterior NO SHALL conservarse como si correspondieran al filtro
inválido.

#### Scenario: Rango de fechas inválido

- **WHEN** el usuario fija Desde en 2026-12-10 y Hasta en 2026-12-01
- **THEN** aparece un error junto a los campos
- **AND** no se envía una consulta a `/resultados`
- **AND** no se muestran las filas de la consulta anterior

### Requirement: Limpiar filtros y desplazamiento

SHALL existir «Limpiar filtros», que restablece paciente, fechas y clase. Cambiar cualquier filtro
SHALL reiniciar el desplazamiento a cero.

#### Scenario: Limpiar filtros

- **WHEN** el usuario pulsa «Limpiar filtros»
- **THEN** los cuatro filtros quedan vacíos
- **AND** la paginación vuelve al primer desplazamiento
- **AND** se consulta con los filtros vacíos

### Requirement: Tabla del historial

La tabla institucional SHALL mostrar Fecha y hora, Paciente y caso, Imagen, Predicción del modelo,
Confianza informada, Modelo y versión, y Acciones. La fecha SHALL ser absoluta con año y la hora en
segunda línea con formato seguro `es-EC`. Paciente SHALL ser el código interno y caso SHALL
enlazarse a su ruta.

#### Scenario: Fila institucional

- **WHEN** el historial institucional muestra una inferencia
- **THEN** la fila incluye fecha, paciente, caso enlazado, imagen, predicción, confianza, modelo y «Ver resultado»

### Requirement: Presentación de los valores de la tabla

La imagen SHALL mostrarse abreviada con fuente mono de 12 a 13 px y alternativa accesible para el
identificador completo. La predicción SHALL usar la utilidad compartida, sin convertir clases
desconocidas en normal ni usar éxito para benigno. La confianza ausente SHALL mostrarse como raya o
«No disponible».

#### Scenario: Clase desconocida en el historial

- **WHEN** una inferencia informa una clase no reconocida
- **THEN** se muestra «Sin clasificar»
- **AND** no se presenta como «Sin nódulos detectados»

### Requirement: Acceso a la inferencia concreta

La acción visible SHALL ser «Ver resultado» y SHALL navegar a la inferencia concreta del caso. El
modelo SHALL mostrar nombre y versión sin duplicar el prefijo `v`. En la variante por caso SHALL
omitirse paciente y caso repetidos, conservando el acceso a la inferencia.

#### Scenario: Ver resultado desde el historial

- **WHEN** el usuario pulsa «Ver resultado»
- **THEN** se abre el caso con la pestaña Resultados y esa inferencia seleccionada

### Requirement: Paginación por ámbito

En el ámbito institucional SHALL usarse el total informado y el desplazamiento real, con
`LIMITE_POR_PAGINA = 20`. En el ámbito del caso la paginación SHALL ser local de 20 en 20, sin volver
a descargar las inferencias al cambiar de página. NO SHALL enviarse parámetros inexistentes.

#### Scenario: Segunda página del historial de caso

- **WHEN** el caso tiene más de 20 inferencias y el usuario avanza de página
- **THEN** se muestran las siguientes 20 sin una nueva petición
- **AND** el orden es el recibido de la API

### Requirement: Invalidación de respuestas obsoletas

`useHistorial` SHALL invalidar respuestas obsoletas al cambiar filtros, `casoId`, entre historial
institucional y de caso, y al desmontar. SHALL reiniciar la paginación al cambiar de contexto y NO
SHALL mostrar datos de otro caso durante la transición.

#### Scenario: Cambio de caso

- **WHEN** el usuario pasa del historial de un caso a otro
- **THEN** no se muestran filas del caso anterior mientras carga el nuevo

### Requirement: Carga, error y vacío

La pantalla SHALL distinguir carga, error, vacío y datos disponibles. NO SHALL mostrar «Sin
inferencias» cuando la consulta falló y SHALL conservar «Reintentar» con los filtros actuales. Un
fallo del selector de pacientes NO SHALL convertirse en una lista aparentemente completa.

#### Scenario: Error con filtros activos

- **WHEN** la consulta falla con un filtro de clase activo
- **THEN** se muestra el error con «Reintentar»
- **AND** no se muestra el estado vacío
- **AND** al reintentar se conserva el filtro de clase
