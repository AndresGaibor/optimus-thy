# Proposal

## Why

La comparación y el historial existen desde antes de la Fase 6.6, pero no expresan con precisión
su alcance: la comparación muestra tarjetas con una tabla completa por imagen, oculta que trabaja
sobre una ventana de 50 inferencias y presenta «Coinciden» con tono de éxito, como si fuera un
acierto clínico. El historial no valida el rango de fechas, pagina en memoria sin conservar la
lista del caso y su filtro de paciente se limita a los primeros 50 del padrón.

Además, la Fase 6.5 se entregó sin change de OpenSpec y dejó tres pendientes en las pantallas de
Resultados: el orden de las inferencias se reordena en el cliente, el reintento de artefactos
refresca ambos recursos y el estado incierto del registro de conclusión se pierde al cerrar el
diálogo.

## What Changes

- **Comparación**: encabezado médico sin «Investigación», banda única de cinco métricas, nota de
  alcance de la consulta (50 de N), panel de selección de imágenes y matriz transpuesta del grupo
  seleccionado, con veredicto explícito `No verificable` cuando faltan clases válidas.
- **Agrupación**: identidad de versión por `modelo.id` + `modelo.version`, todas las ejecuciones
  conservadas, grupos separados cuando el mismo `imagen_id` aparece en casos distintos, orden
  discrepancias → coincidencias → sin comparación con fechas inválidas protegidas.
- **Historial**: DataPanel con filtros, tabla y paginación; selector de paciente con búsqueda
  paginada, validación `desde <= hasta`, `Limpiar filtros`, paginación de servidor en el ámbito
  institucional y paginación local sin recargar en el ámbito del caso.
- **Semántica compartida**: una sola correspondencia de clases en `resultadosFormato.ts`
  (`Benigno` neutral, `Maligno` danger, `Sin nódulos detectados` neutral, `Sin clasificar` neutral),
  reutilizada por comparación, historial y conclusión.
- **Resultados (pendientes de 6.5)**: conservar el orden de la API, refrescar solo el recurso que
  corresponde por tipo de artefacto y mantener el estado incierto de la conclusión mientras no se
  pueda determinar el resultado del registro.
- **OpenSpec**: este change registra la Fase 6.6 y deja constancia de que la Fase 6.5 se entregó
  sin change propio; no archiva ningún change ni marca aprobación visual.

## Capabilities

### New Capabilities

Ninguna: se modifican capacidades existentes.

### Modified Capabilities

- `comparacion-resultados`: alcance de la ventana, banda de resumen, selección y matriz por grupo.
- `historial-inferencias`: DataPanel, filtros validados, paginación por ámbito y navegación al
  resultado concreto.
- `resultados-inferencia`: orden de la API, refresco de artefactos y conclusión incierta.

## Impact

Solo frontend: páginas y componentes locales de comparación, historial y resultados, utilidades de
formato compartidas, estilos locales, pruebas e historias de Storybook. No cambia backend,
contratos, dependencias ni otros worktrees.

## Non-Goals

- No se crea un endpoint de comparación ni de historial.
- No se añaden descargas ni registro de conclusiones a comparación o historial.
- No se calculan métricas nuevas (sensibilidad, AUC, precisión) ni rankings de modelos.
- No se modifica el espacio de investigación.
- No se archivan los changes pendientes ni se marca aprobación visual del diseñador.
