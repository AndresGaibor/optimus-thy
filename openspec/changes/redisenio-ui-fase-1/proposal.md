# Proposal

## Why

La interfaz actual transmite una identidad de producto genérica: marca índigo, navegación teñida por rol, acción primaria neutra y controles de 44 px que reducen la densidad operativa. En una herramienta clínica y de investigación usada durante horas, esa combinación resta precisión percibida, desperdicia ancho útil en la tabla de Usuarios y mezcla la identidad de rol con la marca.

La fase 1 de «Clinical Precision» fija una dirección sobria y funcional —azul petróleo, densidad de escritorio, jerarquía tipográfica corta y una única superficie de datos— sin cambiar rutas, permisos, sesión ni comportamiento clínico.

## What Changes

- Reemplazar la paleta de marca por primitivas y alias semánticos en azul petróleo (`#245D82` claro, `#8DBBDD` oscuro), con `surface-sidebar`, `selection` y estados `primary-hover`/`primary-pressed`; conservar roles, IA, éxito, advertencia, error y clases clínicas.
- Reducir la escala tipográfica operativa: headline 1.5 rem, title 1 rem, body 0.875 rem, small 0.8125 rem, caption 0.75 rem; conservar `display` para contextos públicos.
- Fijar sidebar de 232 px mediante `--sidebar-width`, fondo `surface-sidebar`, navegación agrupada, ítems de 34 px, iconos de 16 px y estado activo con `selection`.
- Unificar la marca en `BrandMark` (símbolo 32×32, icono 20×20, wordmark 14/600) y retirar la duplicación basada en `Activity` en `SidebarLayout`; sustituir el símbolo ECG de `AuthLayout` por `BrandMark`.
- Mostrar el rol activo bajo el wordmark y mover «Mi perfil» al área inferior del sidebar, sin tocar `homePathFor`, `SessionContext`, `ROLES`, `logout` ni `cambiarRolActivo`.
- Ajustar `ProfileMenu` (disparador 36 px, avatar 32 px, iniciales sobre `selection`), `PageHeader`, `Button`, `Input`, `Select`, `Table` y `Pagination` a las dimensiones y tokens nuevos.
- Rehacer la pantalla Usuarios como una sola superficie (filtros, tabla y paginación), con búsqueda de 320 px, tabla sin reservas `w-80`, roles como texto y acciones `Editar` + `ActionsMenu` (Gestionar roles, Copiar correo, Activar/Desactivar).
- Corregir `ActionsMenu`: apertura hacia arriba cuando no hay espacio, límite de viewport, scroll interno, navegación Home/End y restauración de foco.
- Actualizar `DESIGN.md`, JSDoc e historias afectadas; eliminar las contradicciones sobre índigo, navegación por rol, radios y escala tipográfica.

## Capabilities

### New Capabilities

- `clinical-precision`: fundamentos visuales y de interacción del rediseño: paleta semántica, escala tipográfica, densidad, marca única, controles base y superficie de datos reutilizable.

### Modified Capabilities

- `marco-de-aplicacion`: cambia el requisito de densidad y navegación (34 px, iconos 16 px) y el de contexto activo (rol visible bajo la marca, «Mi perfil» en el área inferior).
- `gestion-de-usuarios`: cambia el requisito de acciones de fila (menú con Gestionar roles y Copiar correo, además de Activar/Desactivar), el de identidad (peso y tamaños nuevos) y el de paginación (recuento compacto con una sola página).

## Impact

Afecta `frontend/src/styles/tokens.css`, `frontend/src/layout/AppShell.tsx`, siete componentes del sistema de diseño, cuatro archivos de la pantalla Usuarios, `DESIGN.md`, historias y pruebas visuales. No modifica backend, contrato OpenAPI, base de datos, dependencias, rutas, permisos, autenticación ni inferencia. Los tokens globales repercuten en todas las pantallas; las regresiones se comprueban con los gates y capturas de las pantallas representativas.
