# Tareas

- [x] Unificar marca y rol en `BrandMark`/`SidebarBody`, con símbolo de 32 px, wordmark y rol en una columna, y agrupar la navegación de los tres roles en `AppShell`. Verificar con `bun run typecheck` y una captura del AppShell.
- [x] Ajustar `ProfileMenu` a 52 px, con selector solo si hay más de un rol y etiqueta «Área de trabajo»; conservar foco, Escape y cierre externo. Verificar con pruebas de menú.
- [x] Crear `DataPanel` en el sistema de diseño, registrarlo en el barril y documentarlo con historia. Verificar con `ui:check` y `catalogo:test`.
- [x] Extender `ActionsMenu` con `accessibleLabel`, `icon` y `separatorBefore`, iconos Lucide y posicionamiento por tamaño efectivo. Verificar navegación por teclado, discapacitados y foco.
- [x] Integrar Usuarios en `DataPanel`: título y descripción exactos, botón con Plus, filtros sin borde propio, tabla de 52–56 px y acciones móviles dentro del menú. Verificar pruebas de usuarios.
- [x] Integrar Instituciones en `DataPanel`: título y descripción exactos, columnas, conteo en el pie y acciones con confirmación. Verificar pruebas de instituciones.
- [x] Rediseñar `TableroPage`: encabezado, aviso operativo, banda de volumen, actividad y servicios; extraer `TableroVolumen`, `TableroActividad` y `TableroServicios`. Verificar estados de carga, error, actualización y servicios.
- [x] Documentar en `DESIGN.md` y actualizar historias con estados claros/oscuros, responsive y datos largos.
- [x] Ejecutar `ui:check`, `tamanos`, `lint`, `format:check`, `typecheck`, `test` y `catalogo:build`; generar las capturas integradas y la entrega sin commit. `catalogo:test` no es ejecutable en este worktree porque el addon de Storybook resuelve `node_modules` del repo operativo; el build del catálogo sí termina correctamente.
