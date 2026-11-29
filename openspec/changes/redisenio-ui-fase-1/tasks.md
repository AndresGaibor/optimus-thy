# Tasks

## 1. Fundamentos

- [x] 1.1 Actualizar `frontend/src/styles/tokens.css`: primitivas petróleo, alias semánticos claros/oscuros, `surface-sidebar`, `selection`, `primary-hover`, `primary-pressed`, `--sidebar-width: 14.5rem`, `--control-radius: 0.375rem` y escala tipográfica nueva; exponerlos en `@theme inline`. Verificación: `cd frontend && bun run ui:check`.
- [x] 1.2 Actualizar `DESIGN.md`: retirar índigo, acción primaria neutra, navegación por rol, radios y escala anteriores; documentar Clinical Precision y las dimensiones nuevas. Verificación: revisión contra `tokens.css`.

## 2. Marca y marco

- [x] 2.1 Ajustar `BrandMark.tsx` a símbolo 32×32, SVG 20×20, fondo `brand`, radio 6 px y wordmark 14/600; conservar la API pública. Verificación: historia de BrandMark y `bun run ui:check`.
- [x] 2.2 Modificar `SidebarLayout.tsx`: `w-(--width-sidebar)`, fondo `surface-sidebar`, paddings 12/16, marca única, rol bajo el wordmark, ítems de 34 px con iconos 16, grupos opcionales, activo `selection` y foco de 2 px. Mantener `SidebarNavItem` compatible con `group?`. Verificación: historias de Shell/Sidebar y `bun run tamanos`.
- [x] 2.3 Modificar `AppShell.tsx`: conservar las rutas de `NAV_BY_ROLE` y organizarlas en los grupos del encargo; mover «Mi perfil» al área inferior; no tocar sesión, `homePathFor`, `ROLES`, `logout` ni `cambiarRolActivo`. Verificación: `bun run test` del routing/sesión y capturas de los tres roles.
- [x] 2.4 Sustituir el símbolo ECG de `AuthLayout.tsx` por `BrandMark` sin rediseñar el formulario. Verificación: historia de acceso y `bun run ui:check`.

## 3. Componentes compartidos

- [x] 3.1 Ajustar `PageHeader.tsx`: `text-headline`, descripción 14/20, separación 4/24 px y acciones alineadas a la derecha o debajo. Conservar la API. Verificación: historia de PageHeader.
- [x] 3.2 Ajustar `Button.tsx`, `Input.tsx` y `Select.tsx` a 36/32/44 px, padding 12, texto 14, iconos 16, radios y estados hover/pressed/foco; conservar `loading`, `disabled`, `aria-busy`, `asChild`, `aria-invalid` e iconos. Verificación: historias y `bun run test` de componentes.
- [x] 3.3 Ajustar `Table.tsx` (encabezado 36 px, fondo `surface-subtle`, padding 12, filas 52–56) y `StatusBadge.tsx` (variante compacta `kind="user"` con punto de 6 px). No cambiar clasificaciones clínicas. Verificación: historias y `bun run ui:check`.
- [x] 3.4 Ajustar `Pagination.tsx`: integrar al pie, 13 px, 40 px de alto y texto «1 usuario»/«N usuarios» con una página; conservar rango y controles con varias. Actualizar expectativas visuales afectadas. Verificación: test de Usuarios y `bun run test`.
- [x] 3.5 Corregir `ActionsMenu.tsx`: flip vertical, límite de viewport con scroll interno, foco inicial, flechas, Home/End, Escape, clic externo y restauración de foco; conservar el portal y las opciones deshabilitadas. Verificación: historia interactiva con `play` y `bun run test`.

## 4. Pantalla Usuarios

- [x] 4.1 Refactorizar `UsuariosPage.tsx` para eliminar `max-w-*`, `mx-auto` y padding exterior; agrupar filtros, tabla y paginación en una superficie única; extraer la superficie o la cabecera si se supera el baseline de 649 líneas. Verificación: `bun run tamanos` y captura a 1440×900.
- [x] 4.2 Ajustar `UsuariosFiltros.tsx`: búsqueda flexible de 320 px con `startIcon`, institución 220, estado 144, limpiar solo con filtros activos, etiquetas 13/500, gap 12 y wrap/apilado móvil; conservar debounce, parámetros y callbacks. Verificación: test de filtros y captura a 1366×768.
- [x] 4.3 Ajustar `UsuariosTabla.tsx` y `UsuariosEncabezadoOrdenable.tsx`: anchos 35/15/28/10/112–128 px, sin `w-80`, nombre 14/500, correo 13, roles como texto, estado compacto, `Editar` ghost y `ActionsMenu` con Gestionar roles/Copiar correo/Activar o Desactivar; conservar bloqueo de la propia cuenta y progreso. Verificación: test de Usuarios y capturas con menú abierto.
- [x] 4.4 Verificar los cuatro diálogos (nuevo, editar, roles, desactivar) con los tokens nuevos, sin cambiar validaciones, datos ni confirmaciones. Verificación: tests existentes y captura de Nuevo usuario/Gestionar roles.

## 5. Documentación y evidencia

- [x] 5.1 Actualizar JSDoc de cinco secciones e historias afectadas; marcar las historias de agente con `tags: ['ai-generated']`; no ampliar baselines. Verificación: `bun run ui:check`, `bun run catalogo:test`.
- [x] 5.2 Ejecutar los gates del encargo en `frontend/`: `bun run ui:check`, `bun run tamanos`, `bun run lint`, `bun run format:check`, `bun run typecheck`, `bun run test`, `bun run build`, `bun run catalogo:test`, `bun run catalogo:build`. Catálogo completo: 331 pruebas en verde con config temporal que permite el `node_modules` enlazado; historias afectadas tras las correcciones finales: 46 pruebas en verde.
- [x] 5.3 Generar y abrir las capturas solicitadas (1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844), incluidos Usuarios, menú, diálogos, ProfileMenu, sidebars por rol, tema oscuro, navegación móvil y pantallas de regresión; sin datos reales.
- [x] 5.4 Entregar resumen, archivos, resultados reales, capturas, desviaciones y pendientes. No hacer commit, push ni despliegue.

## 6. Entrada administrativa

- [x] 6.1 Redirigir `/administrador` a `/administrador/tablero` y actualizar el mapa de pantallas. Verificación: `cd frontend && bun run test -- administrador-inicio` y `bun run typecheck`.
