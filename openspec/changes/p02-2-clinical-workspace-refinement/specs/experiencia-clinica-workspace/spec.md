# experiencia-clinica-workspace Delta

## ADDED Requirements

### Requirement: Contexto clínico reconocible

La barra de contexto SHALL mostrar código interno del paciente, código del caso y fecha del caso.
Un caso único NO SHALL generar un selector redundante; varios casos SHALL ofrecer un selector con
código y fecha. Si falta el código del caso SHALL mostrarse «Código no disponible» y bloquear las
acciones que dependan del contexto. La identidad del paciente solo SHALL mostrarse con autorización
explícita del flujo P02.1; el contexto conserva el código interno.

#### Scenario: Un solo caso

- **WHEN** el paciente tiene un único caso
- **THEN** la barra muestra paciente, caso y fecha sin selector de caso
- **AND** ofrece «Abrir ficha» y «Cambiar paciente»

### Requirement: Workspace de dos columnas y paneles únicos

El workspace SHALL mostrar a la izquierda el visor de ecografías y a la derecha un panel «Resultado
de IA» y otro «Conclusión médica». Mientras exista un resultado verificado y no haya trabajo activo,
NO SHALL renderizarse una tarjeta permanente de preparación. Los estados de análisis ausente, en
curso, error, incertidumbre o pendiente de verificación SHALL conservar su aviso y acciones reales.

#### Scenario: Resultado histórico sin trabajo activo

- **WHEN** la ecografía seleccionada tiene un resultado verificado y no hay trabajo activo
- **THEN** el panel derecho muestra solo «Resultado de IA» y «Conclusión médica»
- **AND** el estado del análisis aparece en la cabecera del resultado

#### Scenario: Subir ecografía con permiso

- **WHEN** la sesión incluye `imagen.cargar` y no hay operación bloqueante
- **THEN** «Subir ecografía» aparece en el encabezado de «Ecografías del caso»
- **AND** sin permiso o con bloqueo la acción no se ofrece

### Requirement: Inspector único y datos del resultado

El inspector SHALL mostrar fecha y versión del modelo una sola vez y el historial solo con más de un
análisis. La etiqueta «Más reciente» SHALL mostrarse solo si el orden es verificable; con fechas
iguales SHALL desambiguar con código corto.

#### Scenario: Varios análisis con fechas iguales

- **WHEN** existen varios análisis con la misma fecha y modelo
- **THEN** el selector distingue cada resultado por código corto
- **AND** no inventa la etiqueta «Más reciente»

### Requirement: Clasificación global y del nódulo

La clasificación global y las puntuaciones por nódulo SHALL mostrarse una sola vez cuando coinciden
exactamente; si difieren SHALL distinguirse explícitamente sin recalibrar. Una clase desconocida
SHALL mostrarse como «Sin clasificar».

#### Scenario: Clase desconocida

- **WHEN** la inferencia informa una clase no reconocida
- **THEN** se muestra «Sin clasificar» y no se asume benignidad

### Requirement: Valores dudosos, sin nódulos y aviso de límites

Valores nulos o inválidos SHALL mostrarse como «No disponible», sin convertirlos a cero ni
complementarlos. Sin nódulos SHALL mostrarse «La IA no detectó nódulos en esta imagen. Esto no
confirma ausencia de enfermedad.». El aviso de límites SHALL permanecer visible junto a las
puntuaciones.

#### Scenario: Puntuación nula y cero real

- **WHEN** un nódulo informa 0 en una clase y `null` en la otra
- **THEN** se muestra «0 %» y «No disponible» sin inventar el complemento

### Requirement: Detalles técnicos accesibles

Los detalles técnicos SHALL ser una divulgación con `aria-expanded`, `aria-controls`, foco visible y
botón de copia con etiqueta accesible. SHALL incluir IDs completos de caso, imagen e inferencia,
código de versión, dimensiones, puntuación de detección, parámetros y disponibilidad de recursos,
sin imprimir URLs firmadas. Cerrado, el detalle solo ocupa su control.

#### Scenario: Abrir y copiar identificador

- **WHEN** el médico abre «Detalles técnicos» y activa copiar en un identificador
- **THEN** el detalle muestra el valor completo y el botón tiene nombre accesible
- **AND** se anuncia el resultado de la copia sin exponer URLs firmadas

### Requirement: Estado de la conclusión médica

El panel de conclusión SHALL mostrar su estado como «Registrada», «Pendiente de revisión» o «Sin
verificar» según datos confirmados. Si está registrada SHALL mostrar «Decisión sobre el resultado de
IA: Aceptado / Corregido / Descartado», fecha y observaciones solo si no están vacías. NO SHALL
montar permanentemente una tabla de UUID.

#### Scenario: Conclusión pendiente

- **WHEN** la inferencia no tiene conclusión registrada
- **THEN** el panel muestra «Registra tu criterio clínico de forma independiente de la IA.» y
  «Registrar conclusión»
- **AND** no muestra identificadores UUID permanentes

### Requirement: Verificación de contexto en el diálogo

El diálogo de conclusión SHALL verificar el contexto con referencias legibles (paciente, caso,
ecografía y análisis) y permitir consultar los UUID completos en un detalle técnico expandible.
Aceptar la salida de IA NO SHALL presentarse como diagnóstico.

#### Scenario: Confirmación de escritura

- **WHEN** el médico abre el diálogo de conclusión
- **THEN** se muestran paciente, caso, ecografía ordinal/fecha y análisis legibles
- **AND** los UUID completos quedan disponibles al expandir «Detalles técnicos»

### Requirement: Etiquetas y disponibilidad del visor

El visor SHALL presentar las vistas con etiquetas «Original», «Hallazgos de IA», «Superposición»,
«Máscara» y «Contorno», conservando valores internos y verificaciones de geometría. Si solo Original
está disponible SHALL mostrar texto y «Otras vistas no disponibles»; con varias vistas SHALL mostrar
el selector «Vista» y «Disponibilidad de vistas».

#### Scenario: Solo Original disponible

- **WHEN** la imagen original existe pero no hay geometría ni artefactos derivados
- **THEN** se muestra «Original» y «Otras vistas no disponibles»
- **AND** no aparece un selector con una única opción útil

### Requirement: Motivos y transición del visor

Los motivos de ausencia SHALL listarse bajo demanda con «No se puede verificar la ubicación de las
marcas del modelo.» y «No hay un archivo disponible para este análisis.». Al perder la vista activa
SHALL volver a Original solo si está disponible y anunciar una vez «La vista seleccionada ya no está
disponible. Se muestra la imagen original.». Si Original falta SHALL mostrar error explícito.

#### Scenario: Cambio de nódulo sin artefacto

- **WHEN** estaba activa Máscara y el nódulo seleccionado no tiene máscara
- **THEN** el visor vuelve a Original
- **AND** anuncia una sola vez «La vista seleccionada ya no está disponible. Se muestra la imagen original.»

#### Scenario: Original ausente

- **WHEN** la ecografía no tiene URL original válida
- **THEN** el visor muestra un error explícito de imagen original no disponible
- **AND** nunca presenta otro recurso como si fuera el original

### Requirement: Lienzo proporcional

El lienzo SHALL usar un alto dependiente del espacio útil (`clamp(300px, 48dvh, 520px)` en
escritorio) y ajustar la imagen de forma proporcional sin recortar ni deformar. SHALL conservar la
geometría del SVG y las marcas verificadas.

#### Scenario: Imagen retrato en escritorio

- **WHEN** una ecografía retrato se muestra en el lienzo
- **THEN** la imagen conserva su relación de aspecto y queda contenida sin recorte
- **AND** el SVG de hallazgos comparte la misma geometría

### Requirement: Ampliación única y reintentos diferenciados

La barra SHALL ofrecer una única acción «Ampliar visor»; la vista ampliada SHALL conservar la
representación, la selección, el zoom y el foco al cerrar. El reintento de Original SHALL refrescar
imágenes y el de un derivado SHALL refrescar resultados, distinguiendo ausencia, fallo de carga y
permisos.

#### Scenario: Fallo de recurso derivado

- **WHEN** falla la carga de una máscara
- **THEN** el visor muestra error de carga y Reintentar del derivado
- **AND** la imagen original sigue disponible al volver a Original
