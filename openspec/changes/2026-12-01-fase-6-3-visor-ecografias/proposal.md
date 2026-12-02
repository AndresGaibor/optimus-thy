# Proposal

## Why

La galería abre el visor desde un botón fuera de las tarjetas, el diálogo usa el tamaño estándar, la imagen visible depende de una segunda imagen oculta para detectar fallos y las operaciones de subida no bloquean cierres ni envíos duplicados. La Fase 6.3 convierte la visualización en una estación de trabajo clínica y completa las guardias pendientes de subida e inferencia.

## What Changes

- Refinar la galería con tarjetas de miniatura 4:3, acciones diferenciadas y un único visor seleccionado por `imagen.id`.
- Crear una estación de visualización a pantalla completa oscura en ambos temas, con encabezado, herramientas, miniaturas, lienzo, inspector y barra de estado.
- Mantener zoom, pan, brillo y contraste en una primitiva local, con límites y reinicio por imagen.
- Detectar carga y error sobre la imagen visible y permitir refrescar el listado para renovar la URL firmada sin perder la selección.
- Reforzar la subida múltiple con archivos rechazados visibles, retiro previo, guardia síncrona, bloqueo de cierre y reconciliación explícita.
- Conservar el trabajo incierto del seguimiento, permitir reintentar la misma consulta y descartar encolados tardíos tras desmontar.

## Capabilities

### New Capabilities

- `estacion-ecografias`: galería, visor clínico, ajustes de presentación, subida y seguimiento del caso.

## Impact

Solo frontend: galería y visor del caso, diálogo compartido, hook de subida, seguimiento, estilos locales y pruebas. No cambia backend, contratos, dependencias ni otros worktrees.
