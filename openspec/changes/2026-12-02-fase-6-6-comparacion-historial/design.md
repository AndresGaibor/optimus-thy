# Design

## Contexto

`/medico/comparacion` y `/medico/historial` consumen la API real; no existe endpoint de
comparación ni de historial. La primera agrupa en el cliente la ventana de 50 resultados de
`GET /resultados`; el segundo consulta `GET /resultados` con filtros y paginación de servidor, o
`GET /casos/{caso_id}/inferencias` sin paginación cuando la ruta incluye un caso.

La Fase 6.5 añadió resultados institucionales, inspector por nódulo y conclusión médica. Tres
pendientes quedaron abiertos: reordenación en `ResultadosDelCaso`, refresco doble de artefactos y
pérdida del estado incierto al cerrar el diálogo de conclusión.

## Decisiones

### 1. Utilidad única de clasificación

`frontend/src/pages/medico/resultadosFormato.ts` es la única correspondencia de salidas clínicas:

| Código | Texto | Tono |
|---|---|---|
| `benigno` | Benigno | neutral |
| `maligno` | Maligno | danger |
| `sin_nodulo` | Sin nódulos detectados | neutral |
| otro, `null` o inválido | Sin clasificar | neutral |

Se elimina la copia de `conclusion/compartidos.ts` y las de `comparacion/agrupacion.ts` e
`historial/compartidos.ts` pasan a consumir esta utilidad. El código original se conserva en
`ClasificacionResultado.codigo`.

### 2. Identidad, agrupación y veredicto

- Clave de grupo: `imagen_id` + `caso_id`. Si un mismo `imagen_id` aparece en casos distintos, se
  generan grupos separados marcados `conflicto`, con aviso visible; nunca se fusionan en silencio.
- Versión: `modelo.id@modelo.version`. Dos ejecuciones de la misma versión cuentan como una versión
  y se muestran como filas separadas.
- Veredictos: `coinciden`, `difieren`, `sin_comparacion`, `no_verificable`.
  - `< 2` versiones → `sin_comparacion`.
  - `≥ 2` versiones y alguna clase desconocida o nula → `no_verificable`.
  - `≥ 2` versiones y una sola clase válida → `coinciden`; clases distintas → `difieren`.
- Resumen consistente: `imagenes = coincidencias + discrepancias + sinComparacion + noVerificable`;
  `comparables = coincidencias + discrepancias`. La banda muestra cinco cifras fijas y una nota
  cuando hay grupos `no_verificable` fuera del cálculo.
- Orden de grupos: discrepancias, coincidencias, sin comparación, no verificable; dentro, fecha
  descendente con `Date.parse` protegido (fecha inválida al final, desempate por clave).

### 3. Comparación: composición

`PageHeader` (sin eyebrow) → aviso clínico compacto → `ComparacionResumen` (una superficie, cinco
columnas) → nota de alcance (recibidas, total, ventana, truncamiento) → espacio de dos columnas:
`ComparacionSelectorImagen` (280–320 px) y `ComparacionDetalle` con `ComparacionMatriz`.

La selección es local: `clave = casoId + '::' + imagenId`. Cambiar el filtro no dispara peticiones.
Si la selección deja de existir, se elige el primer grupo visible y se anuncia con texto visible.
Cambiar de filtro no reinicia la consulta.

`ComparacionMatriz` transpone el grupo: primera columna «Información» (200–220 px) y una columna por
inferencia (≥ 160 px), con desplazamiento horizontal local y sin desbordar la página.

### 4. Historial

`HistorialInferenciasPage` usa `DataPanel` (filtros, tabla, paginación). En el ámbito institucional
la paginación es de servidor (`limite=20`, `desplazamiento`). En el ámbito del caso la lista se
consulta una vez y se pagina en memoria; cambiar de página no vuelve a pedir las inferencias.
`useHistorial` invalida respuestas por generación al cambiar filtros, caso o al desmontar, y
distingue carga, error, vacío y datos. `desde > hasta` bloquea la consulta y muestra error junto a
los campos, sin conservar filas del rango anterior.

`SelectorPacienteFiltro` sustituye al `select` de los primeros 50 pacientes y conserva el código
seleccionado aunque no esté en la página visible.

### 5. Resultados

- `ResultadosDelCaso` conserva el orden recibido y selecciona por `id`; una inferencia solicitada
  inexistente se informa, no se sustituye.
- `ResultadoArtefactos`: Original reintenta con el refresco de imágenes; Máscara, Superposición y
  MGAC, con el de resultados. El estado de carga/error se reinicia al cambiar inferencia, nódulo o
  tipo; se permite reintentar aunque la URL renovada sea idéntica.
- `ConclusionMedica`: el estado incierto se conserva en el contenedor, indexado por
  `casoId`+`inferenciaId`; al reabrir se consulta primero la decisión real. Una consulta negativa
  inmediata no habilita un POST automático ni se interpreta como prueba de inexistencia.

## Riesgos

- El resumen representa la ventana consultada, no la institución: la UI debe decirlo siempre.
- La comparación no puede garantizar que falten versiones fuera de la ventana; el texto no afirma
  que una imagen «nunca» se comparó.
- La conclusión incierta no puede resolverse si el usuario abandona la página: se documenta como
  limitación del contrato.

## Verificación

Pruebas Vitest del proyecto `app` para comparación, historial, selector de inferencia y conclusión;
`typecheck`, `ui:check`, `tamanos`, lint y formato de los archivos modificados; historias CSF3 de
comparación e historial con estados de carga, vacío, error y contenido; capturas 01–04 con API
simulada.
