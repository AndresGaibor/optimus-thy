# Proposal

## Why

CasoPage carga los cuatro recursos en un solo `Promise.all` y presenta el contenido en una página vertical. Un error de resultados o consentimientos bloquea o falsea el resto, el seguimiento de inferencias puede solaparse y la ficha usa tarjetas expandidas poco densas. La Fase 6.2 la convierte en un espacio de trabajo por pestañas con recursos independientes y operaciones estables.

## What Changes

- Organizar el caso con breadcrumb, encabezado, banda de resumen, pestañas y contenido activo.
- Cargar caso, ecografías, resultados y consentimientos por separado, con errores y reintentos independientes.
- Mantener la subida y el seguimiento de inferencias en un coordinador estable, con consultas secuenciales y sin solapamiento.
- Refinar consentimientos con DataPanel, registro validado, revocación confirmada y bloqueo de análisis cuando el requisito no se puede verificar.
- Separar estado e historial de ficha; mostrar versiones en tabla e inspector lateral de solo lectura.
- Refinar la cronología como una línea de hitos con iconos y actor.
- Extraer la validación del alta de pacientes a un módulo independiente y eliminar las advertencias de react-refresh.

## Capabilities

### New Capabilities

- `espacio-trabajo-caso`: composición, estados y operaciones del caso clínico y sus recursos.

## Impact

Solo frontend: páginas y componentes del caso, consentimientos, ficha, cronología, exportación, ajustes de pacientes y pruebas. No cambia backend, contratos, dependencias ni otros worktrees.
