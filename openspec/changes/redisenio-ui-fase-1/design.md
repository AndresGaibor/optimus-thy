# Design

## Context

Ver `proposal.md` para la motivación y los deltas de `specs/` para el comportamiento exigido.

Estado relevante del repo en `cdf7ebd`:

- `frontend/src/styles/tokens.css` es la única hoja global (381 líneas): primitivas `oklch`, semánticos, `@theme inline` y tema `.dark`. `--sidebar-width` vale 17 rem, pero `SidebarLayout` usa `w-64` (16 rem) y no consume el token.
- `primary` es gris neutro; `brand` es índigo. No existen `surface-sidebar`, `selection`, `primary-hover` ni `primary-pressed`.
- `SidebarLayout.tsx` tiene 275 líneas y ya supera el límite de 220; `UsuariosPage.tsx` tiene 649. El gate `scripts/tamanos.ts` usa baseline ratchet y falla si un archivo crece.
- La navegación se construye en `AppShell.tsx` con `NAV_BY_ROLE` y una lista plana de `SidebarNavItem`.
- La spec `marco-de-aplicacion` vigente exige ítems de 44 px e iconos de 20 px; la de `gestion-de-usuarios` exige el menú solo con Activar/Desactivar. Ambas se modifican en este change.
- `ui:check` vigila tokens, colores literales, valores arbitrarios y documentación JSDoc; su baseline no debe ampliarse.

## Goals / Non-Goals

**Goals:**

- Aplicar la paleta, tipografía, radios y densidad de Clinical Precision sin una segunda hoja de tokens.
- Dejar el sidebar en 232 px reales mediante el token, con navegación agrupada y marca única.
- Convertir Usuarios en una superficie única con tabla semántica, acciones explícitas y sin paddings duplicados.
- Corregir teclado, foco y posicionamiento de `ActionsMenu` y `ProfileMenu` sin dependencias nuevas.
- Mantener los gates y las historias en verde, con evidencia visual real.

**Non-Goals:**

- Rediseñar otras páginas, el formulario de acceso, los diálogos de usuarios o el flujo de sesión.
- Introducir sidebar colapsable, barra superior de escritorio, drawers o un conmutador de tema.
- Tocar backend, OpenAPI, base de datos, rutas, permisos o inferencia.

## Decisions

### 1. Tokens exactos en `tokens.css`, con primitivas hex y alias semánticos

Se añaden primitivas `--primitive-petrol-*` con los HEX del encargo y alias semánticos (`--brand`, `--primary`, `--surface-sidebar`, `--selection`, `--primary-hover`, `--primary-pressed`, `--ring`). `@theme inline` expone `surface-sidebar`, `selection`, `selection-foreground`, `primary-hover` y `primary-pressed` como utilidades.

Alternativa considerada: convertir los HEX a `oklch()` como el resto del archivo. Se descarta para que la revisión pueda comparar el valor exacto aprobado; la conversión puede hacerse después sin cambiar la API.

`--sidebar-width` pasa a `14.5rem` (232 px), `--control-radius` a `0.375rem` y se conserva `--content-max-width: 88rem`. Los tokens de rol, IA, éxito, advertencia, error y clases clínicas no cambian de valor ni de significado.

### 2. Escala tipográfica: sustituir los tokens semánticos existentes

Se actualizan `--type-size-*` y `--type-line-height-*` de headline, title, body, small y caption; `display` se conserva. Los componentes del alcance consumen `text-headline`, `text-title`, `text-body`, `text-small` y `text-caption`, no `text-3xl` ni `text-sm`. El tamaño raíz no se toca.

Riesgo asumido: `text-body` baja de 16 a 14 px en todas las pantallas. Se revisan el tablero administrativo y una pantalla clínica en las capturas.

### 3. Sidebar: token, grupos opcionales y una sola marca

`SidebarLayout` cambia `w-64` por `w-(--width-sidebar)`, fondo `surface-sidebar`, padding horizontal de 12 px y superior de 16 px. `SidebarNavItem` gana `group?: string`; los ítems consecutivos con el mismo grupo se renderizan bajo un título `text-caption font-medium text-muted-foreground` sin fondo ni icono. Sin `group`, la lista sigue siendo plana, de modo que las historias y consumidores actuales no se rompen.

El estado activo usa `selection`/`selection-foreground` y `aria-current` de `NavLink`; hover con `border-subtle`; foco con `outline` de 2 px sobre `ring`. Se elimina `BrandBlock` basado en `Activity` y se compone `BrandMark` + rol en texto secundario. `AppShell` conserva todas las rutas y añade los grupos del encargo; «Mi perfil» se mueve al área inferior antes del control de cuenta.

Alternativa considerada: una prop `groups` separada. Se descarta porque obliga a migrar todas las historias y consumidores y duplica el modelo de datos.

### 4. Marca: un solo componente y un solo símbolo

`BrandMark` fija el símbolo en 32×32, el SVG interno en 20×20, fondo `brand`, radio de 6 px y wordmark de 14/600. `SidebarLayout` lo reutiliza; `AuthLayout` sustituye el icono de electrocardiograma por `BrandMark` sin tocar el formulario.

### 5. Controles y tabla: dimensiones, no nuevas APIs

`Button` mantiene variantes y `asChild`; ajusta alturas 36/32/44, padding 12 px, texto 14 y gap 8. `Input` y `Select` fijan 36 px y borde `input`. `Table` fija encabezado de 36 px, fondo `surface-subtle`, padding horizontal 12 px y celdas de 52–56 px. `StatusBadge` recibe una variante compacta para `kind="user"`: texto Activo/Inactivo y punto de 6 px, sin píldora saturada; las clasificaciones clínicas no cambian.

### 6. Usuarios: una superficie y una tabla que aprovecha el ancho

`UsuariosPage` elimina `max-w-*`, `mx-auto` y padding exterior de la sección raíz; el `main` del shell es el único responsable. Filtros, tabla y paginación se envuelven en una superficie `bg-surface border rounded-lg` sin sombra. Si la composición de `Card` obliga a paddings duplicados, se crea un patrón pequeño `DataSurface` en `design-system/patterns/` o `templates/`, no una tarjeta nueva por filtro.

La tabla usa `colgroup`/anchos porcentuales (35/15/28/10 y 112–128 px para acciones) y elimina `w-80`. Roles como texto separado por « · » con `obtenerEtiquetaRol`. `Editar` queda visible como ghost `sm`; `ActionsMenu` agrupa Gestionar roles, Copiar correo y Activar/Desactivar.

Para respetar el límite de 220 líneas, la superficie y la cabecera de la tabla se extraen a archivos pequeños dentro de `pages/admin/` o `design-system/patterns/`; `UsuariosPage` no puede superar su baseline de 649.

### 7. ActionsMenu: posicionamiento y teclado sin Radix DropdownMenu

Se conserva el portal. Al abrir se mide el disparador con `getBoundingClientRect`; si el espacio inferior es menor que la altura estimada del panel, se abre hacia arriba; el panel se limita con `maxHeight` al viewport y `overflow-y: auto`. El foco entra en la primera opción habilitada; ArrowDown/ArrowUp, Home/End, Escape y clic externo se gestionan con el patrón actual. Al abrir un diálogo, el menú se cierra primero y devuelve el foco al disparador.

### 8. Verificación y evidencia

Se ejecutan los gates del encargo en `frontend/` y se generan capturas con `bun run capturar` o Playwright local. No se actualizan baselines para ocultar violaciones. Las historias nuevas o modificadas llevan `tags: ['ai-generated']` y JSDoc de cinco secciones.

## Risks / Trade-offs

- **Cambio global de tokens afecta pantallas fuera del alcance** → capturas del tablero administrativo y de una pantalla clínica; los gates visuales y de tamaño se ejecutan completos.
- **Contraste insuficiente en algún estado** → validar `#245D82`/blanco, `#8DBBDD`/`#14212C`, `muted-foreground` y `selection` antes de cerrar; ajustar solo si el ratio no alcanza, informando la desviación.
- **Tests que dependen de textos o clases** («Mostrando N de N usuarios», `w-80`) → actualizar expectativas visuales, nunca las operaciones.
- **Límite de 220 líneas** → extraer subcomponentes pequeños; no ampliar `tamanos-baseline.json`.
- **Menú y diálogo compiten por el foco** → cerrar el menú antes de abrir el diálogo y restaurar el foco al disparador.
- **Regresión funcional en la propia cuenta** → conservar la condición de bloqueo y probarla con la cuenta autenticada.

## Migration Plan

Trabajo en la rama `redisenio-ui-fase-1` y worktree aislado. No hay migración de datos ni despliegue. El rollback es revertir los cambios de la rama; no se toca `main`.

## Open Questions

Ninguna que cambie specs, enfoque o tareas. La aprobación estética final es posterior y se apoya en las capturas.
