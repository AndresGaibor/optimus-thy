# Proposal: observabilidad-errores-app

## Why

Hoy los errores inesperados de la aplicación solo quedan en la consola del navegador o en los
logs del backend, sin una vista donde revisarlos y corregirlos. El `ErrorBoundary` del frontend
ya tiene un `TODO` para enviarlos a la observabilidad del backend, y el backend no persiste sus
excepciones no controladas para consulta posterior.

## What Changes

- Añadir la tabla `errores_app` en PostgreSQL para guardar errores del frontend y del backend,
  agrupables por huella, con mensaje y traza saneados, ruta, `request_id`, usuario y rol cuando
  existan, y marca de resuelto.
- Exponer `POST /observabilidad/errores` para que el frontend reporte errores inesperados y
  `GET /observabilidad/errores`, `GET /observabilidad/errores/{huella}` y
  `POST /observabilidad/errores/{huella}/resolver` para consulta y cierre desde administración.
- Registrar automáticamente las excepciones no controladas del backend en la misma tabla desde
  el manejador global de excepciones.
- Capturar en el frontend errores de render del `ErrorBoundary`, `window.onerror` y
  `unhandledrejection`, enviando un payload mínimo sin datos clínicos ni de sesión.
- Añadir la pantalla «Errores» al panel de administración con listado agrupado, filtros básicos,
  detalle lateral con traza y acción «Marcar como resuelto».
- Aplicar la retención operativa configurable (`RETENCION_ERRORES_DIAS`) con la purga existente.

## Capabilities

### New Capabilities

- `observabilidad-errores`: registro, saneo, consulta, resolución y retención de errores
  inesperados de backend y frontend.

### Modified Capabilities

Sin capacidades modificadas.

## Impact

Backend FastAPI/SQLAlchemy/Alembic (modelo, migración, router, manejador de excepciones,
retención), contrato OpenAPI `contracts/openapi.json`, frontend React/TypeScript (cliente API,
captura global de errores, ruta y pantalla de administración, historia Storybook y pruebas),
fixtures MSW sintéticos y documentación OpenSpec. No se añaden servicios, dependencias externas
ni se envían datos a terceros. No se altera la auditoría inmutable existente.
