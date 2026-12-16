# Design: observabilidad-errores-app

## Context

El backend ya emite logs JSON con `request_id` y mantiene una auditoría inmutable para eventos
sensibles. El frontend usa React con `ErrorBoundary`, pero solo escribe en consola. No existen
servicios externos de telemetría y el despliegue es Docker Compose con PostgreSQL propio.

## Goals / Non-Goals

- Goals: registrar errores inesperados de frontend y backend, agruparlos por huella, consultarlos
  desde administración y marcarlos como resueltos, sin servicios externos y sin datos clínicos.
- Non-Goals: métricas Prometheus, trazas distribuidas, analítica de comportamiento de usuarios,
  integración con Sentry/ELK/Datadog, reemplazo de la auditoría inmutable o captura de datos
  personales.

## Decisions

1. **Tabla única `errores_app`.** Una fila por ocurrencia con `origen` (`frontend` o `backend`),
   `huella` SHA-256 de origen, tipo, mensaje normalizado y ruta; `mensaje`, `tipo`, `traza`,
   `ruta`, `metodo`, `request_id`, `usuario_id`, `rol`, `user_agent`, `ocurrido_en`,
   `resuelto_en` y `resuelto_por`. La lista agrupa por `huella` con conteo y primera/última
   ocurrencia; la resolución actualiza las ocurrencias pendientes de esa huella.
2. **Ingesta acotada.** El endpoint `POST /observabilidad/errores` acepta un JSON pequeño con
   límites estrictos de longitud. El servidor sanea mensaje y traza (redacta correos, tokens,
   query strings y secuencias largas de dígitos, recorta longitud), nunca guarda cuerpo de
   petición ni parámetros de consulta y no registra datos clínicos. Funciona con sesión
   autenticada (asocia usuario y rol activo) o sin sesión para cubrir la pantalla de acceso, bajo
   el límite global existente.
3. **Captura backend.** El manejador global de excepciones no controladas sigue registrando el
   log y además inserta de forma tolerante a fallos una fila `origen=backend` con tipo y traza
   saneados y el `request_id`. Un fallo al persistir el error nunca cambia la respuesta 500.
4. **Captura frontend.** Un módulo sin dependencias instala `window.onerror` y
   `unhandledrejection`; `ErrorBoundary.componentDidCatch` llama al mismo reportador. Se usa
   `fetch` con `keepalive` y `credentials: 'include'`, se deduplica por huella en una ventana
   corta y cualquier fallo del envío se ignora sin provocar otro error. La ruta enviada es el
   `pathname` normalizado (UUID reemplazados por `:id`), sin query string.
5. **Consulta y resolución.** `GET /observabilidad/errores` requiere permiso `auditoria.leer`,
   pagina y filtra por origen y estado; `GET /observabilidad/errores/{huella}` devuelve la
   última traza y las últimas ocurrencias; `POST /observabilidad/errores/{huella}/resolver`
   marca las pendientes con la hora del servidor y el administrador que resolvió.
6. **Pantalla de administración.** Ruta `/administrador/errores`, entrada «Errores» en el grupo
   Sistema junto a Modelos y Correo, usando `PageHeader`, `FilterBar`, `Table`, `Pagination`,
   `EmptyState`, `Callout`, `Skeleton` y `Dialog` del sistema de diseño. Estados: carga, error
   con reintento, vacío sin filtros, vacío con filtros y listado; detalle lateral con traza y
   acción de resolver.
7. **Retención.** Se añade `RETENCION_ERRORES_DIAS` (90 días por defecto) a `Settings` y la
   purga existente borra ocurrencias resueltas o no resueltas anteriores al corte, en lotes,
   cuando `PURGA_HABILITADA` está activo; sin la bandera solo cuenta candidatos.

## Risks / Trade-offs

- Un atacante podría inundar la ingesta anónima: mitigado con el límite global por IP/sesión,
  validación estricta de tamaños, deduplicación en cliente y purga configurable.
- El saneo puede recortar texto útil de una traza: se prioriza no almacenar datos personales y
  se conservan tipo, ruta y primeras líneas de la traza.
- Un error del propio mecanismo de persistencia no debe romper la respuesta de error: se captura
  y se registra únicamente en el log.

## Migration Plan

Migración `0035_errores_app.py` crea la tabla, índices y clave foránea opcional a `usuarios`.
`downgrade` elimina la tabla. Los cambios de contrato se regeneran con
`backend/scripts/export_openapi.py` y `bun run gen:api`. Sin migración de datos existentes.
Rollback: revertir el commit y ejecutar la bajada de la migración si se revierte el esquema.
