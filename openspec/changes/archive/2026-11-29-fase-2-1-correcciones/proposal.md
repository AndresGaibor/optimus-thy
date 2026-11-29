# Proposal

## Why

La revisión externa de la Fase 2 encontró diferencias entre la especificación y la implementación: el tablero conserva tarjetas separadas y una raíz incorrecta, Instituciones mantiene una columna de código y contenedores redundantes, Usuarios trunca el nombre y la entrega visual no usa el arnés integrado. La deuda aceptada de `UsuariosPage` también aumentó de 649 a 656 líneas.

## What Changes

- Corregir la estructura y la composición del Tablero: raíz `section`, orden, aviso, volumen en una superficie, actividad y servicios en una superficie, proporción 62/38 y apilado por ancho disponible.
- Unificar volumen y servicios en superficies únicas con los tokens y medidas indicados.
- Integrar encabezado y tabla de actividad, añadir los mapeos de solicitudes de derechos y tratar fechas inválidas.
- Ajustar Instituciones a cuatro columnas, descripción exacta y Editar visible con menú solo para estado.
- Corregir el wrapping y los anchos de Usuarios, reservando Estado y Acciones.
- Extraer una responsabilidad presentacional de `UsuariosPage` para volver a 649 líneas y revertir su baseline.
- Ampliar las pruebas del tablero y resolver la ejecución de `catalogo:test` desde el worktree.
- Incorporar historias integradas y seis capturas con AppShell.

## Capabilities

### Modified Capabilities
- `tablero-administrativo`: estructura, superficies, actividad y estados.
- `gestion-de-instituciones`: columnas, contenedor y acciones.
- `gestion-de-usuarios`: wrapping y anchos de tabla, sin cambio de lógica.
- `marco-de-aplicacion`: evidencia visual integrada mediante el arnés existente.

## Impact

Solo frontend, pruebas, historias, OpenSpec y documentación de entrega. Sin cambios de API, contratos, permisos, autenticación, datos ni dependencias. Sin commit, push, merge ni despliegue.
