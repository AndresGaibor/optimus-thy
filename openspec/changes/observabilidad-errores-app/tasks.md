# Tasks

## 1. Backend

- [x] 1.1 Crear el modelo `ErrorApp`, la migración `0035_errores_app.py` y el servicio de saneo y
  registro en `backend/app/observabilidad/`. Verificación: migración aplicada por el runner de
  pruebas y pruebas unitarias de saneo.
- [x] 1.2 Implementar los endpoints de ingesta, listado agrupado, detalle y resolución con
  permisos y validaciones. Verificación: pruebas focalizadas de API.
- [x] 1.3 Registrar excepciones no controladas del backend en el manejador global y añadir la
  retención `RETENCION_ERRORES_DIAS` a la purga existente. Verificación: pruebas de integración
  y de retención.
- [x] 1.4 Exportar el contrato OpenAPI actualizado. Verificación: `test_openapi.py` y
  `backend/scripts/export_openapi.py`.

## 2. Frontend

- [x] 2.1 Añadir el cliente API de observabilidad y el módulo de captura de errores con
  `ErrorBoundary`, `window.onerror` y `unhandledrejection`. Verificación: pruebas unitarias de
  captura y deduplicación.
- [x] 2.2 Añadir la pantalla «Errores» en administración con listado, filtros, estados, detalle
  lateral y resolución, usando el sistema de diseño y sus historias. Verificación:
  `check:iter`, `ui:check`, `tamanos` y `catalogo:test` sobre las historias afectadas.
- [x] 2.3 Regenerar `frontend/src/api/schema.d.ts` y añadir handlers MSW sintéticos. Verificación:
  pruebas de la pantalla y del contrato.

## 3. Cierre

- [x] 3.1 Ejecutar verificaciones focalizadas y gates proporcionales; revisar la pantalla en
  navegador real con evidencia visual.
- [x] 3.2 Revisar el cambio completo y resumir archivos, pruebas y limitaciones.
