# Entrega UI 2.1

## Alcance

Corrección de la Fase 2 tras la revisión externa. Solo frontend, pruebas, historias, OpenSpec y evidencia. Sin cambios de API, contratos, permisos, autenticación, base de datos ni dependencias.

## Correcciones

### Tablero

- Raíz única `section` con un solo `h1` «Tablero del administrador».
- Orden: aviso operativo, volumen, actividad y servicios.
- Volumen en una superficie con cinco celdas y divisores; actividad y servicios en dos superficies con proporción 62/38 y apilado por ancho.
- Actividad con etiqueta humana, código original, total y última actividad; fechas inválidas como «Fecha no disponible»; códigos desconocidos como «Otro evento».
- «Actualizar» deshabilitado mientras hay una solicitud; sin polling.

### Instituciones

- Exactamente cuatro columnas: Institución, Usuarios activos, Estado y Acciones.
- Código dentro de Institución; sin columna separada ni padding redundante.
- Descripción exacta y «Nueva institución» alineada a la derecha.
- «Editar» visible junto al menú; menú solo con Activar o Desactivar.
- En móvil, Usuarios activos se resume dentro de la celda y no hay scroll horizontal global.

### Usuarios

- Nombre completo y correo envueltos, sin truncado; la fila crece.
- Anchos de escritorio: Usuario 43 %, Institución 22 %, Roles 35 % del espacio disponible; Estado 80 px; Acciones 128 px.
- Acciones compactas para que «Editar» y el menú quepan sin desbordamiento.
- `UsuariosPage` reducida a 590 líneas; baseline de `tamanos` sin incremento.

## Medidas comprobadas

| Medida | Resultado |
|---|---|
| Usuarios 1366: columnas | 377 / 193 / 307 / 80 / 128 px |
| Usuarios 1366: desbordamiento | `clientWidth = scrollWidth = 1084` |
| Instituciones 1366: acciones | 128 px de celda y 128 px de contenido |
| Instituciones 390: documento | `scrollWidth = innerWidth = 390` |
| Tema oscuro | `html.dark`, fondo `rgb(20, 29, 38)` |

## Evidencia

- `01-tablero-1440x900.png`
- `02-tablero-1366x768.png`
- `03-tablero-oscuro-1366x768.png`
- `04-usuarios-1366x768.png`
- `05-instituciones-1366x768.png`
- `06-instituciones-390x844.png`

Capturas generadas con Playwright Chromium desde `catalogo-static`, sobre `AppShell`, sesión administrativa sintética y el arnés MSW.

## Verificación

| Comando | Resultado |
|---|---|
| `bun run typecheck` | OK |
| `vitest --project=app` sobre tablero, usuarios e instituciones | 39 pruebas OK |
| `vitest --project=storybook` sobre `AppFlows.stories.tsx` | 9 pruebas OK |
| `bun run lint` | 0 errores; 7 warnings preexistentes |
| `bun run format:check` | OK |
| `bun run ui:check` | OK |
| `bun run tamanos` | OK |
| `bun run build` | OK |
| `bun run catalogo:build` | OK |
| `openspec validate --strict` y archivado | OK |

## Límites

- `bun run test` completo y `CATALOGO_COMPLETO=1` no terminaron dentro del tiempo del entorno y se cancelaron; las suites acotadas a las tres pantallas y a las historias integradas pasaron.
- Los 7 warnings de lint son previos y ajenos a esta entrega.
- Sin commit, push, merge ni despliegue.
