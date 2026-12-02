# OPTIMUS-THY · Entrega Fase 6.6

Comparación e historial de inferencias, más los pendientes de Resultados de la Fase 6.5.

|Dato|Valor|
|---|---|
|Repositorio|`/home/ubuntu/.omp/wt/optimus-thy-ui-fase-1` (worktree)|
|Rama|`fase4-1-smtp`|
|HEAD|`07981f77c98fd33edf7ce7ab04c502b06feff66f`|
|Change OpenSpec|`openspec/changes/2026-12-02-fase-6-6-comparacion-historial` (válido con `--strict`)|
|Fecha|2026-12-02|

Los cambios de este paquete están **sin commitear**, igual que el resto del trabajo del worktree. No se modificó el backend, no se añadieron dependencias y no se archivó ningún change de OpenSpec.

## Qué se entregó

### 1. Comparación de resultados (`/medico/comparacion`)

- Una sola banda de resumen con cinco métricas reales (Imágenes, Comparables, Coincidencias, Discrepancias, Sin comparación) y sin ceros durante la carga.
- Nota de alcance: inferencias recibidas, total informado por la API y ventana máxima de 50; advierte que una imagen puede estar incompleta sin afirmar que «nunca» se comparó.
- Panel de selección de 280–320 px con cuatro filtros locales (Todas, Discrepancias, Coincidencias, Sin comparación), selección por `casoId::imagenId` y aviso visible cuando el filtro reubica la selección.
- Detalle único con matriz transpuesta: una columna por inferencia (todas las ejecuciones), filas de predicción, confianza, nódulos, máximos por clase y acceso al resultado. El resaltado se limita a la fila de predicción; no hay modelo ganador ni ranking.
- Veredictos `coinciden`, `difieren`, `sin_comparacion` y `no_verificable`; una clase desconocida nunca cuenta como coincidencia. La misma imagen en casos distintos genera grupos separados con aviso de conflicto.
- Máximos de probabilidad calculados solo con valores finitos en [0, 1]; el cero real se conserva y los inválidos no se convierten en cero.
- Archivos: `ComparacionResultadosPage.tsx`, `comparacion/{agrupacion,useComparacion,ComparacionResumen,ComparacionSelectorImagen,ComparacionDetalle,ComparacionMatriz}.tsx`, historia CSF3 y pruebas. `GrupoComparacion.tsx` se eliminó por quedar sin uso.

### 2. Historial de inferencias (`/medico/historial` y `/medico/casos/:casoId/historial`)

- `DataPanel` único con filtros, tabla y paginación; títulos y descripciones institucional y por caso.
- Selector de paciente paginado en lugar del desplegable de 50; validación `Desde <= Hasta` que bloquea la consulta, anuncia el error y descarta filas previas; «Limpiar filtros».
- Tabla con fecha y hora en dos líneas (`es-EC`), imagen abreviada con alternativa accesible, predicción por la utilidad compartida, confianza real (raya si falta), modelo sin duplicar el prefijo `v` y «Ver resultado» hacia la inferencia concreta.
- Paginación de servidor (20) en el ámbito institucional y local en el del caso, con una sola petición por caso y sin reordenar.
- `useHistorial` invalida respuestas obsoletas por generación, limpia al cambiar de caso o contexto y distingue carga, error, vacío y datos; el error conserva «Reintentar» con los filtros actuales.
- Archivos: `HistorialInferenciasPage.tsx`, `historial/{FiltrosHistorial,TablaHistorial,compartidos,useHistorial}`, historia CSF3 y pruebas.

### 3. Pendientes de Resultados (Fase 6.5)

- `ResultadosDelCaso` conserva el orden de la API, selecciona por `id` y no sustituye una inferencia inexistente: muestra «Inferencia no disponible».
- `ResultadoArtefactos` reintenta solo el recurso del tipo elegido (Original → imágenes; Máscara/Superposición/MGAC → resultados), invalida error y estado al cambiar inferencia, nódulo o tipo, y permite reintentar con la misma URL.
- La incertidumbre del registro de conclusión sobrevive al cierre del diálogo y está asociada a `casoId` + `inferenciaId`; al reabrir se consulta la decisión real y no se envía un POST automático. Si se abandona la página, el estado se pierde (documentado en el componente).
- Se compactaron separaciones y el visor (tipos de artefacto + lienzo + barra inferior) quedó en una superficie única; el lienzo mide 320–380 px de alto con `object-fit: contain`.
- Archivos: `ResultadosDelCaso.tsx`, `ResultadoInferencia.tsx`, `resultados/{ResultadoArtefactos,ResultadoConclusion,useConclusionMedica}`, `ConclusionMedica.tsx`, `conclusion/useEnvioConclusion.ts`, reglas `.resultado-*` de `tokens.css`, pruebas.

### Base compartida

- `resultadosFormato.ts` es la correspondencia única: benigno neutral, maligno danger, sin nódulo neutral («Sin nódulos detectados»), desconocido «Sin clasificar». Añade `probabilidadMaxima`, `formatearProbabilidad`, `partesFechaHora` y un `idCorto` que no deja guiones colgando.
- `conclusion/compartidos.ts` dejó de duplicar `RESULTADOS`/`SIN_CLASIFICAR` y reexporta el tipo compartido.

## Verificación ejecutada

Todo se ejecutó **después de la última edición** de cada archivo, sobre el checkout de trabajo.

|Comprobación|Comando|Resultado|
|---|---|---|
|Tipos|`bun run typecheck`|sin errores|
|Pruebas de la fase (6 archivos)|`bunx vitest run --project=app src/test/{comparacion-resultados,historial-inferencias-page,selector-inferencia,conclusion-medica,resultado-artefactos,caso-espacio}.test.tsx`|47/47|
|Historias de la fase|`bunx vitest run --project=storybook src/pages/medico/{ComparacionResultadosPage,HistorialInferenciasPage}.stories.tsx`|9/9|
|Controles de UI|`bun run ui:check`|OK, sin violaciones nuevas|
|Tamaños|`bun run tamanos`|OK; baseline de 6 archivos intacto|
|Producción|`bun run build`|OK (2311 módulos; aviso de chunk > 500 kB ya existente)|
|Formato y lint|`bunx prettier --check` y `bunx eslint` sobre los archivos tocados|sin hallazgos|
|OpenSpec|`openspec validate 2026-12-02-fase-6-6-comparacion-historial --strict`|válido|

Pruebas específicas incluidas en el ZIP (`archivos/frontend/src/test/`):

- `comparacion-resultados.test.tsx` — 14 casos: coincidencias, discrepancias, varias ejecuciones por versión, tres versiones, clase desconocida, probabilidades inválidas/cero, truncamiento, filtro local sin petición, navegación, error con reintento, vacío, carga sin ceros y conflicto de imagen entre casos.
- `historial-inferencias-page.test.tsx` — 9 casos: tabla institucional, paginación de servidor, paginación local por caso con una sola petición, rango inválido, error sin falso vacío, respuestas obsoletas, limpiar filtros y navegación.
- `resultado-artefactos.test.tsx` — reintento por tipo y limpieza al cambiar de nódulo.
- `conclusion-medica.test.tsx` ampliado — incertidumbre persistente y consulta al reabrir.
- `selector-inferencia.test.tsx` y `caso-espacio.test.tsx` ajustados a los contratos actuales.

## Capturas

API simulada con Playwright sobre el servidor de desarrollo; datos sintéticos rotulados (`PAC-0001`, `PAC-0002`, `CASO-0001`, `CASO-0002`, sesión `medico.demo@clinica.local`). La ecografía es un SVG con el texto «ECOGRAFÍA SINTÉTICA · DATOS NO CLÍNICOS». Ninguna captura contiene datos clínicos reales ni resultados de modelos reales.

|Archivo|Tamaño de ventana|Qué muestra|
|---|---|---|
|`capturas/01-comparacion-desktop.png`|1440×900|Encabezado, aviso, banda de resumen, nota de alcance y matriz con tres versiones|
|`capturas/02-comparacion-mobile.png`|390×844|Resumen en cuadrícula, filtros y selector apilados, inicio del detalle|
|`capturas/03-historial-desktop.png`|1440×900|DataPanel, filtros validados y tabla institucional|
|`capturas/04-resultados-refinados.png`|1440×900|Resultados desde la parte superior: encabezado, inferencia, visor unificado|

No se registraron errores de consola ni de página durante las capturas.

## Estructura del paquete

- `ENTREGA.md`: este informe.
- `archivos/`: solo los archivos nuevos y modificados de esta iteración, con la ruta original. Incluye componentes, hooks, historias, pruebas, tokens, el change OpenSpec y `contracts/openapi.json`; además, dependencias locales de lectura (design system y clientes API).
- `diff/cambios-fase6-6.patch`: parche contra `HEAD` de los archivos versionados, más los nuevos con `--no-index` y la eliminación de `GrupoComparacion.tsx`. No se tocó el índice de Git.
- `capturas/`: las cuatro PNG.

## Limitaciones y deuda

- **No existe endpoint de comparación**: la ventana de 50 y el agrupado son cálculo de cliente; la pantalla lo dice explícitamente. Un total mayor que 50 puede dejar imágenes incompletas, y se advierte.
- **Historial del caso**: `GET /casos/{id}/inferencias` no pagina; se descarga una vez y se recorta en memoria (20 por página).
- **Incertidumbre de la conclusión**: se conserva mientras la página de resultados siga montada; al abandonarla se pierde y vuelve a consultarse la decisión al reabrir. El contrato no permite distinguir «no se registró» de «se registró y se perdió la respuesta», y así se informa en la interfaz.
- **Fecha nativa**: los campos `type="date"` muestran el formato del navegador; en un navegador con locale español aparece `dd/mm/aaaa`.
- **Deuda de baseline**: los 6 archivos registrados (`mocks/handlers.ts`, `admin/UsuariosPage.tsx`, `screens/doctor/ClinicalRecordsScreen.tsx`, `screens/doctor/PatientDetailScreen.tsx`, `screens/researcher/Datasets.tsx`, `screens/researcher/ModelMetrics.tsx`) siguen por encima de su límite y no se tocaron; ningún archivo de esta fase se añadió al baseline.
- **Capturas**: la API está simulada en el navegador; no se ejecutó inferencia real ni se usó GPU. Los estados de error y vacío se cubren en pruebas e historias, no en las capturas.
