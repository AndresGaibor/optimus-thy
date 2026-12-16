# experiencia-clinica-workspace Delta

## ADDED Requirements

### Requirement: Contexto clínico reconocible

La barra de contexto SHALL mostrar siempre el código interno del paciente y el código del caso
seleccionado, además de la fecha del caso. Un caso único NO SHALL generar un selector redundante;
varios casos SHALL ofrecer un selector con código y fecha completos. Si falta el código del caso
SHALL mostrarse «Código no disponible» y bloquear las acciones que dependan del contexto.

#### Scenario: Un solo caso

- **WHEN** el paciente tiene un único caso
- **THEN** la barra muestra paciente, caso y fecha sin selector de caso
- **AND** ofrece «Abrir ficha» y «Cambiar paciente»

### Requirement: Identidad autorizada en contexto

Para una sesión con `paciente.leer`, el contexto SHALL ofrecer «Ver identidad» y reutilizar el
diálogo autorizado P02.1. El nombre SHALL mostrarse solo tras verificación explícita, en memoria, y
SHALL limpiarse al cambiar paciente, rol o sesión, sin persistir PII en URL, almacenamiento ni logs.

#### Scenario: Ver identidad en contexto

- **WHEN** el médico autorizado abre «Ver identidad» y confirma la consulta
- **THEN** el diálogo muestra la identidad verificada y el contexto muestra nombre y apellidos
- **AND** al cambiar paciente, rol o sesión la identidad visible se limpia

### Requirement: Búsqueda clínica por nombre con partículas

La búsqueda por nombre SHALL admitir partículas y nombres cortos solo si incluye al menos un término
significativo de 3+ letras o números que no sea partícula. Una consulta formada solo por partículas
o términos cortos SHALL rechazarse antes de llamar a la API con el mismo criterio en frontend y
backend.

#### Scenario: Partículas y nombres cortos

- **WHEN** el médico busca un nombre con partículas o nombres cortos acompañado de un término
  significativo de al menos 3 letras o números
- **THEN** la consulta se envía sin PII en la URL
- **AND** una consulta formada solo por partículas o términos cortos se rechaza antes de llamar a la
  API con el mismo criterio en frontend y backend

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
análisis. La cabecera SHALL ofrecer un salto visible a la conclusión sin duplicar su acción de
escritura.

#### Scenario: Salto a conclusión desde el resultado

- **WHEN** existe un resultado verificado y el panel de conclusión queda más abajo
- **THEN** la cabecera del resultado muestra «Ir a conclusión»
- **AND** el enlace lleva al panel «Conclusión médica» sin ejecutar la acción de escritura

### Requirement: Historial clínico inequívoco

El historial SHALL etiquetarse por fecha y modelo visibles. Si colisionan SHALL añadir segundos
válidos que distingan y, si persiste, una referencia corta inequívoca, conservando el ID exacto como
`value` y los IDs completos en el detalle técnico. «Más reciente» SHALL mostrarse solo si el máximo
por instante parseado es único y todas las fechas son válidas.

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
verificar» según datos confirmados. Si está registrada SHALL mostrar «Resultado de IA aceptado /
corregido / descartado» —o la decisión equivalente sin alterar la categoría persistida—, fecha y
observaciones solo si no están vacías. NO SHALL montar permanentemente una tabla de UUID.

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

El visor clínico SHALL presentar las vistas con etiquetas «Original», «Hallazgos de IA» y
«Superposición», conservando valores internos y verificaciones de geometría, sin ofrecer «Máscara» ni
«Contorno» al médico. Si solo Original está disponible SHALL mostrar texto y «Otras vistas no
disponibles»; con varias vistas SHALL mostrar el selector «Vista» y «Disponibilidad de vistas».

#### Scenario: Solo Original disponible

- **WHEN** la imagen original existe pero no hay geometría ni artefactos derivados
- **THEN** se muestra «Original» y «Otras vistas no disponibles»
- **AND** no aparece un selector con una única opción útil

#### Scenario: Varias vistas clínicas

- **WHEN** el resultado tiene Original y Superposición disponibles
- **THEN** el selector «Vista» ofrece «Original», «Hallazgos de IA» y «Superposición»
- **AND** no ofrece «Máscara» ni «Contorno»

### Requirement: Vista inicial del visor clínico

El visor clínico SHALL mostrar «Superposición» por defecto cuando esté disponible junto con
«Original»; si falta Superposición SHALL mostrar «Original».

#### Scenario: Superposición ausente

- **WHEN** el resultado no tiene superposición pero sí Original
- **THEN** el visor muestra «Original» por defecto

### Requirement: Motivos y transición del visor

Los motivos de ausencia SHALL listarse bajo demanda con «No se puede verificar la ubicación de las
marcas del modelo.» y «No hay un archivo disponible para este análisis.». Al perder la vista activa
SHALL volver a Original solo si está disponible y anunciar una vez «La vista seleccionada ya no está
disponible. Se muestra la imagen original.». Si Original falta SHALL mostrar error explícito.

#### Scenario: Cambio de nódulo sin artefacto

- **WHEN** estaba activa Superposición y el nódulo seleccionado no tiene superposición
- **THEN** el visor vuelve a Original
- **AND** anuncia una sola vez «La vista seleccionada ya no está disponible. Se muestra la imagen original.»

#### Scenario: Original ausente

- **WHEN** la ecografía no tiene URL original válida
- **THEN** el visor muestra un error explícito de imagen original no disponible
- **AND** nunca presenta otro recurso como si fuera el original

### Requirement: Lienzo proporcional

El lienzo SHALL usar un alto dependiente del espacio útil (`clamp(300px, 48dvh, 520px)` en
escritorio y más altura en viewports de al menos 1000 px) y ajustar la imagen de forma proporcional
sin recortar ni deformar, sin ampliar imágenes pequeñas por encima de su tamaño natural. SHALL
conservar la geometría del SVG y las marcas verificadas.

#### Scenario: Imagen retrato en escritorio

- **WHEN** una ecografía retrato se muestra en el lienzo
- **THEN** la imagen conserva su relación de aspecto y queda contenida sin recorte
- **AND** el SVG de hallazgos comparte la misma geometría

### Requirement: Fixtures clínicos coherentes

Los fixtures que representen resultados válidos SHALL cumplir la clasificación global y la
puntuación derivadas del contrato de `_resultado` del job de inferencia: sin nódulos no clasifica,
un nódulo maligno produce resultado maligno con la máxima probabilidad maligna, y sin malignos
produce resultado benigno con la máxima probabilidad benigna. Los escenarios diseñados para probar
datos inconsistentes SHALL quedar identificados expresamente fuera de esa garantía.

#### Scenario: Fixture válido con nódulo maligno

- **WHEN** un fixture válido contiene un nódulo de clase maligna
- **THEN** su resultado global es `maligno`
- **AND** su confianza es la máxima `probabilidad_maligno` de los nódulos malignos

#### Scenario: Escenario diseñado para datos inconsistentes

- **WHEN** un fixture representa un estado inválido o inconsistente a propósito
- **THEN** la prueba de coherencia lo excluye mediante una lista explícita
- **AND** no se usa como resultado válido del contrato

### Requirement: Ampliación única y reintentos diferenciados

La barra SHALL ofrecer una única acción «Ampliar visor»; la vista ampliada SHALL conservar la
representación, la selección, el zoom y el foco al cerrar. El reintento de Original SHALL refrescar
imágenes y el de un derivado SHALL refrescar resultados, distinguiendo ausencia, fallo de carga y
permisos.

#### Scenario: Fallo de recurso derivado

- **WHEN** falla la carga de una máscara
- **THEN** el visor muestra error de carga y Reintentar del derivado
- **AND** la imagen original sigue disponible al volver a Original
