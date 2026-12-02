# Proposal

## Why

La pantalla de inferencia conserva un selector de paciente aislado, una galería con varias acciones de análisis y un polling distinto al del caso. La preparación no distingue consentimiento desconocido de ausencia, las operaciones pueden cambiar de caso y la renovación de URLs puede desmontar el visor. La Fase 6.4 unifica el espacio con los coordinadores de las fases 6.2 y 6.3.

## What Changes

- Entrada con DataPanel de pacientes, búsqueda y paginación real de 20 por página, sin selección automática.
- Espacio de paciente con banda de contexto, selección principal de ecografía, preparación/estado y resultados compactos.
- Selección explícita por `imagen.id`, reutilizando el visor de Fase 6.3.
- Requisitos reales de caso, consentimiento e imagen; bloqueo durante preparación, encolado, trabajo activo, estado incierto o subida.
- Seguimiento unificado con estados pendiente, en proceso, completado, error y sin confirmar; reintento de la misma consulta.
- Correcciones de renovación de URL, pan sobre la imagen presentada, foco original y subida con respuesta incierta.
- Ajustes locales aprobados del visor: SHA abreviado, etiquetas en sentence case, móvil compacto y SupportNotice compacto.

## Capabilities

### New Capabilities

- `espacio-inferencia`: entrada, contexto, preparación, seguimiento y resultados del análisis asistido.

## Impact

Solo frontend: pantalla y componentes de inferencia, coordinadores, visor, subida, estilos locales, pruebas y evidencia. No cambia backend, contratos, dependencias ni otros worktrees.
