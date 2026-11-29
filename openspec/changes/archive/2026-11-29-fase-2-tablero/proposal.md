# Proposal

## Why

El PR #117 dejó una dirección visual coherente, pero el marco, la tabla de usuarios, los menús y las pantallas administrativas todavía no forman un sistema repetible. El tablero y las instituciones conservan composiciones anteriores, y los filtros, la tabla y la paginación viven en contenedores separados. Esta fase cierra esa brecha sin cambiar la identidad cromática ni la lógica funcional.

## What Changes

- Agrupar la navegación por rol y unificar la marca con el rol en una sola composición.
- Ampliar `ProfileMenu` para múltiples roles y simplificarlo cuando solo hay uno.
- Introducir `DataPanel` como superficie de datos reutilizable (filtros, contenido y pie).
- Integrar Usuarios e Instituciones en `DataPanel` y ajustar densidad, columnas y acciones.
- Extender `ActionsMenu` con iconos, etiquetas accesibles y separadores.
- Rediseñar el Tablero con volumen, actividad y servicios, incluido el aviso operativo y la actualización manual.
- Documentar y cubrir con historias y pruebas los patrones nuevos.

## Capabilities

### New Capabilities
- `superficie-de-datos`: superficie única para filtros, tabla y pie, con radios y divisores consistentes.
- `tablero-administrativo`: lectura operativa del volumen, la actividad y los servicios.

### Modified Capabilities
- `marco-de-aplicacion`: agrupación de navegación, marca unificada y menú de perfil.
- `gestion-de-usuarios`: tabla, filtros, acciones y densidad.
- `gestion-de-instituciones`: tabla, acciones y contador.

## Impact

Solo frontend y documentación: `AppShell`, `SidebarBody`, `BrandMark`, `ProfileMenu`, `ActionsMenu`, `StatusBadge`, `DataPanel`, Usuarios, Instituciones, Tablero, `DESIGN.md`, Storybook y pruebas. No cambia API, contratos, permisos, autenticación ni datos.
