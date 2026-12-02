# comparacion-resultados Delta

## ADDED Requirements

### Requirement: Alcance explícito de la ventana consultada

La pantalla SHALL informar cuántas inferencias recibió, cuántas informa la API como total y que la
ventana máxima es de 50 inferencias. Los contadores NO SHALL presentarse como estadísticas globales
de la institución.

#### Scenario: Total mayor que la ventana

- **WHEN** `GET /resultados` informa un total de 120 y devuelve 50 inferencias
- **THEN** se muestran 50 recibidas de 120
- **AND** se indica que la comparación solo cubre la ventana consultada

### Requirement: Advertencia de truncamiento

Cuando el total supere la ventana, la pantalla SHALL explicar que los resultados de una imagen pueden
estar incompletos porque otras inferencias quedaron fuera de la consulta. NO SHALL afirmar que una
imagen nunca fue comparada.

#### Scenario: Una sola versión en la ventana

- **WHEN** una imagen recibida tiene inferencias de una única versión de modelo
- **THEN** se marca «Sin comparación» con el texto «Los resultados consultados pertenecen a una sola versión de modelo.»

### Requirement: Banda única de resumen

La banda de resumen SHALL ser una sola superficie con cinco columnas: Imágenes, Comparables,
Coincidencias, Discrepancias y Sin comparación. SHALL usar los valores reales de los grupos
consultados y divisores internos de 1 px. NO SHALL mostrar iconos grandes ni fondos saturados.

#### Scenario: Resumen durante la carga

- **WHEN** la consulta inicial está en curso
- **THEN** no se muestran ceros como si fueran resultados
- **AND** se muestra el estado de carga

### Requirement: Tipografía y tonos del resumen

Las cifras SHALL ser de 28 px con peso 600, las etiquetas de 13 px y el padding de 16 a 20 px.
Coincidencias y Sin comparación SHALL ser neutrales; Discrepancias SHALL usar warning. En móvil la
banda SHALL envolver en una cuadrícula accesible.

#### Scenario: Banda en móvil

- **WHEN** el ancho no permite cinco columnas
- **THEN** las métricas se reordenan en una cuadrícula accesible sin ocultar ninguna

### Requirement: Selección de imágenes

La pantalla SHALL mostrar un panel de selección de 280 a 320 px con los grupos del filtro activo.
Cada elemento SHALL mostrar identificador de imagen, código de paciente, número de versiones y
estado, mediante botones accesibles con estado seleccionado. La selección SHALL ser por imagen y
caso, con la primera imagen disponible cuando no haya selección previa.

#### Scenario: El filtro deja fuera la selección

- **WHEN** el usuario filtra por discrepancias y la imagen seleccionada no es discrepante
- **THEN** se selecciona el primer grupo visible
- **AND** el cambio se comunica en la interfaz
- **AND** no se realiza una petición nueva

### Requirement: Detalle único del grupo seleccionado

La pantalla SHALL mostrar un panel de detalle flexible con 24 px de separación y alineación superior,
y SHALL renderizar únicamente el detalle del grupo seleccionado, nunca una tabla completa por imagen.
El filtro local SHALL incluir «Sin comparación» y NO SHALL enviarse al servidor.

#### Scenario: Filtro local sin comparación

- **WHEN** el usuario elige «Sin comparación»
- **THEN** se listan solo los grupos de una sola versión
- **AND** no se realiza una petición nueva

### Requirement: Matriz transpuesta por grupo

El detalle SHALL encabezarse con imagen, código de paciente, código de caso, estado y acción Abrir
caso. SHALL mostrar la primera columna «Información» y una columna por inferencia registrada, con
nombre de modelo, versión, fecha y hora e identificador corto cuando haga falta.

#### Scenario: Tres inferencias sobre una imagen

- **WHEN** una imagen tiene tres ejecuciones registradas
- **THEN** la matriz muestra tres columnas con sus modelos y versiones
- **AND** ninguna ejecución se oculta ni se agrupa como una sola

### Requirement: Filas y desplazamiento de la matriz

Las filas SHALL ser Predicción del modelo, Confianza informada, Nódulos detectados, Máx. prob.
benigno, Máx. prob. maligno, Fecha de inferencia si no está en el encabezado y Ver resultado. SHALL
permitir desplazamiento horizontal local sin scroll horizontal global.

#### Scenario: Muchas inferencias

- **WHEN** una imagen supera el ancho disponible
- **THEN** la matriz se desplaza solo dentro de su región
- **AND** los textos conservan un tamaño legible

### Requirement: Destacar diferencias sin ranking

Si las predicciones difieren, SHALL destacarse solo la fila de predicción con fondo warning sutil,
manteniendo todas las etiquetas visibles. NO SHALL usarse verde para identificar un modelo ganador ni
añadirse rankings o recomendaciones.

#### Scenario: Predicciones distintas

- **WHEN** dos versiones informan clases distintas
- **THEN** solo la fila de predicción se destaca
- **AND** ninguna versión se presenta como ganadora

### Requirement: Probabilidades máximas independientes

La matriz SHALL calcular el máximo por inferencia usando solo valores number, finitos y entre 0 y 1.
Los valores inválidos NO SHALL convertirse en cero; el cero real SHALL conservarse. SHALL explicar
que los máximos pueden corresponder a nódulos diferentes.

#### Scenario: Probabilidad fuera de rango

- **WHEN** un nódulo informa 1,4 y otro informa 0,6
- **THEN** se usa 0,6 como máximo
- **AND** el valor inválido no se convierte en cero

### Requirement: Veredicto verificable

Una clase desconocida, nula o inválida NO SHALL contar como coincidencia clínica. Con dos o más
versiones y clases no determinables, el grupo SHALL marcarse «No verificable».

#### Scenario: Clase desconocida entre dos versiones

- **WHEN** una imagen tiene dos versiones y una informa una clase desconocida
- **THEN** el grupo se muestra como «No verificable»
- **AND** no suma a Coincidencias ni a Discrepancias
- **AND** se explica que queda fuera del cálculo

### Requirement: Acceso al resultado individual

Cada columna SHALL ofrecer «Ver resultado», que navega a
`/medico/casos/:casoId?tab=resultados&inferencia=:id` con identificadores codificados. NO SHALL abrir
una inferencia de otro caso, crear rutas nuevas, descargar reportes ni registrar conclusiones.

#### Scenario: Abrir la inferencia desde la matriz

- **WHEN** el usuario pulsa «Ver resultado» en una columna
- **THEN** se abre el caso de esa inferencia con la pestaña Resultados y esa inferencia seleccionada
