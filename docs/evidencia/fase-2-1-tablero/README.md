# Evidencia UI 2.1

Capturas integradas sobre `AppShell`, sesión administrativa sintética y el arnés MSW del catálogo. Generadas con Playwright Chromium desde `catalogo-static`.

| Archivo | Vista | Medida |
|---|---|---|
| `01-tablero-1440x900.png` | Tablero, servicio degradado | 1440×900 |
| `02-tablero-1366x768.png` | Tablero, servicio degradado | 1366×768 |
| `03-tablero-oscuro-1366x768.png` | Tablero en tema oscuro | 1366×768 |
| `04-usuarios-1366x768.png` | Usuarios con menú de acciones abierto | 1366×768 |
| `05-instituciones-1366x768.png` | Instituciones, cuatro columnas | 1366×768 |
| `06-instituciones-390x844.png` | Instituciones en móvil | 390×844 |

## Medidas comprobadas

- Tabla de usuarios a 1366: 377 px Usuario, 193 px Institución, 307 px Roles, 80 px Estado y 128 px Acciones; 1084 px de cliente y 1084 px de contenido, sin desbordamiento.
- Tabla de instituciones a 1366: 128 px Acciones y 128 px de contenido, sin desbordamiento.
- Instituciones a 390: `scrollWidth` del documento igual a `innerWidth` (390 px), sin scroll horizontal global.
- Tema oscuro: `html.dark` activo y fondo calculado `rgb(20, 29, 38)`.

## Verificación

- `bun run typecheck`
- `bunx vitest run --project=app src/test/tablero-admin.test.tsx src/test/usuarios-admin.test.tsx src/test/instituciones-admin.test.tsx`
- `bunx vitest run --project=storybook src/flows/AppFlows.stories.tsx`
- `bun run catalogo:build`
