# Design: p02-2-clinical-workspace-refinement

## Contexto

El workspace monta hoy `InferenciaPreparacion` siempre, luego `PanelResultadoWorkspace` y al final
`DialogoNuevoAnalisis`. Eso produce tres tarjetas permanentes en el panel derecho. El visor usa
etiquetas largas y un párrafo concatenado de ausencias. La conclusión imprime un bloque de tres
UUID y muestra etiquetas de revisión ambiguas.

## Decisiones

### Jerarquía y composición

- `VistaDelCaso` sigue siendo el dueño del estado clínico y de correlación. Pasa a `WorkspacePanelCaso`
  un indicador explícito de si hay resultado verificado y si hay trabajo relevante para la imagen.
- `WorkspacePanelCaso` muestra `InferenciaPreparacion` solo cuando no hay resultado verificado o
  existe trabajo activo/error/incertidumbre/pendiente de verificar. Si hay resultado verificado sin
  trabajo activo, el estado «Completado»/«Análisis anterior» vive en la cabecera de
  `PanelResultadoWorkspace`.
- `PanelResultadoWorkspace` compone un único panel: cabecera con título y estado, acción secundaria
  `Nuevo análisis`, metadatos de fecha/modelo, selector de historial solo si hay más de uno,
  `ResultadoNodulo` en variante plana (sin tarjeta anidada), enlace «Ver informe e historial» y
  `DetalleTecnico` en una fila inferior. La conclusión queda como segundo panel independiente.
- `PanelResultadoWorkspace` envía a `ResultadoConclusion` un contexto clínico legible (código de
  paciente, caso, ordinal/fecha de ecografía, fecha/modelo de inferencia) derivado de los datos ya
  cargados; no realiza llamadas adicionales de identidad.

### Visor

- Se conservan los valores internos y las verificaciones de geometría (`cajaEnImagen`, dimensiones
  coincidentes). El selector clínico solo ofrece Original, Hallazgos de IA y Superposición;
  Máscara y Contorno permanecen en utilidades internas y detalle técnico, sin ofrecerse al médico.
- La disponibilidad se calcula una vez en `ResultadoArtefactos`/`ResultadoControles`:
  - Original requiere `imagen.url`.
  - Hallazgos requiere `imagen.url` y geometría verificada (`hayCajas`).
  - Superposición requiere la URL del artefacto del nódulo activo.
- Por defecto se muestra Superposición cuando Original y Superposición están disponibles; si falta
  Superposición se muestra Original. Con una sola vista disponible (Original), se muestra texto
  «Original» y un acceso «Otras vistas no disponibles» que despliega la lista de motivos. Con más de
  una vista válida se muestra el selector «Vista» con las tres opciones clínicas y un acceso contiguo
  «Disponibilidad de vistas».
- Si el nódulo o la inferencia cambian y la vista activa deja de estar disponible, se vuelve a
  Original si está disponible y se anuncia una sola vez el mensaje normalizado. Si Original no está
  disponible, se muestra error explícito y no se sustituye por un derivado.
- El lienzo usa `clamp(300px, 48dvh, 520px)` en escritorio y ajuste proporcional `object-fit: contain`
  o `preserveAspectRatio` sin recortar ni deformar; el modo ampliado conserva zoom y arrastre.

### Inspector y detalles técnicos

- `ResultadoNodulo` acepta `variante="plano"` y `mostrarTitulo`/`mostrarFecha`/`mostrarDetalleTecnico`
  para integrarse sin tarjeta anidada, manteniendo su uso en `ResultadoInferencia`.
- Coincidencia global/nódulo: con un único nódulo se comparan clase y confianza globales con la
  clase y la probabilidad correspondiente del nódulo. Si coinciden exactamente, se muestra una sola
  vez «Clasificación de IA: …» y las puntuaciones bajo «Puntuaciones del nódulo N»; la puntuación
  global exacta queda en el detalle técnico. Si difieren o hay varios nódulos, se distinguen
  «Clasificación global de IA», «Puntuación global (clase informada)» y «Nódulo N · clase de IA».
- Valores nulos o no finitos se muestran como «No disponible»; no se convierten a cero, no se
  complementan a 100 y no se recalibran. Una clase desconocida se presenta como «Sin clasificar».
- `DetalleTecnico` usa un botón divulgable con `aria-expanded`, `aria-controls`, foco visible,
  `ChevronDown`, IDs completos (caso, imagen, inferencia), versión, dimensiones, puntuación de
  detección, parámetros, disponibilidad de recursos y botones de copia con `aria-label`. No imprime
  URLs firmadas.

### Conclusión médica

- `ResultadoConclusion` no monta `IdentificacionConclusion`; muestra estado legible
  («Registrada», «Pendiente de revisión», «Sin verificar»), decisión mapeada a «Aceptado /
  Corregido / Descartado», fecha, observaciones solo si no están vacías y una acción
  «Ver conclusión» o «Registrar conclusión».
- `IdentificacionConclusion` pasa a ser el bloque del diálogo: referencias legibles (paciente, caso,
  ecografía ordinal/fecha, análisis) y un detalle técnico expandible con los UUID completos y copia
  accesible. Si falta una referencia legible se muestra «No disponible» sin inventar identidad.
- Se preservan categorías persistidas (`acepta`, `corrige`, `descarta`), validación de notas,
  auditoría, inmutabilidad y manejo de estado incierto/permisos.

### Ajustes finales P02.3

- `InferenciaContexto` recibe el identificador del paciente y, si la sesión incluye
  `paciente.leer`, ofrece «Ver identidad» junto al código. El diálogo autorizado P02.1 se reutiliza
  en modo contexto, consulta `GET /pacientes/{id}/identidad` solo tras acción explícita y devuelve
  nombre y apellidos únicamente en memoria. Un efecto limpia la identidad y cierra el diálogo al
  cambiar paciente, rol, permisos o sesión; nunca toca URL, almacenamiento ni logs.
- La cabecera del contexto muestra siempre paciente y caso seleccionado; el selector de casos solo
  aparece con varios casos y conserva código y fecha completos.
- El historial agrupa por la etiqueta visible (fecha y modelo), añade segundos cuando son válidos y
  distintos, y usa una referencia corta única (o el ID si es corto) si la colisión persiste. «Más
  reciente» se decide por instante parseado y solo si el máximo es único; una fecha inválida o un
  empate máximo no permiten afirmarlo. Los valores de las opciones siguen siendo los IDs exactos y
  los IDs completos viven en `DetalleTecnico`.
- La cabecera del resultado incluye «Ir a conclusión» como salto visible sin duplicar la acción de
  escritura. El lienzo no escala hacia arriba imágenes pequeñas y aprovecha más altura en viewports
  de al menos 1000 px sin cambiar el reparto de controles.
 - En la búsqueda P02.1 se permiten partículas (`de`, `del`, `la`, etc.) y nombres cortos junto a al
   menos un término significativo de 3+ letras o números que no sea partícula. Una consulta formada
   solo por partículas o términos cortos sigue rechazándose antes de llamar a la API, con el mismo
   criterio en frontend y backend.
- Cierre técnico de fixtures: `_resultado` de `backend/app/jobs/manejadores.py` define que sin nódulos
  el resultado es `sin_nodulo` con confianza nula; si existe algún nódulo `maligno`, el resultado es
  `maligno` con la máxima `probabilidad_maligno` de los malignos; en otro caso es `benigno` con la
  máxima `probabilidad_benigno`. Los fixtures válidos (`medicos-p022.ts`, `medicos-p023.ts`) se
  alinean a esa regla sin cambiar el algoritmo de producción. La prueba
  `src/test/coherencia-fixtures.test.ts` recorre los fixtures exportados y separa expresamente los
  escenarios diseñados para datos inconsistentes (`inf-desc`, `inf-punt`, `inf-parcial`, `inf-div`).
- El handler MSW del listado de pacientes acepta rutas con o sin prefijo `/api`, igual que el resto
  de `API` en `handlers.ts`; esto permite cerrar los stories de Pacientes, Inferencia y flujos en la
  validación completa del catálogo.

## Riesgos y mitigaciones

- **Confusión de identidad**: el contexto nunca sustituye un código ausente por UUID; muestra
  «Código no disponible» y bloquea acciones dependientes de contexto.
- **Regresión compartida**: `ResultadoNodulo`, `ResultadoArtefactos` y `ResultadoConclusion` se usan
  en `ResultadoInferencia`; las nuevas props son opcionales con valores por defecto compatibles y se
  actualizan las pruebas y stories afectadas.
- **Accesibilidad**: cambios de copy pueden romper selectores de pruebas; se actualizan aserciones y
  se mantienen nombres accesibles, foco y teclado.
- **Evidencia**: capturas reales con Vite + MSW + Playwright, sin Storybook como requisito.

## Alternativas descartadas

- Mostrar UUID permanentemente como único mecanismo de trazabilidad: se descarta; la trazabilidad se
  conserva en el detalle técnico y en las claves internas.
- Crear un endpoint nuevo para el contexto legible: innecesario; los datos ya cargados en el caso
  permiten componerlo.
- Añadir dependencias de UI o gráficos: no se añade ninguna dependencia.
