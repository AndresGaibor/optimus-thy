# Proposal

## Why

La bitácora registra `127.0.0.1` en la mayoría de sus eventos. El dominio se sirve por
Cloudflare Tunnel hacia nginx y este reenvía a la API, pero el backend tomaba
`request.client.host` ya resuelto por uvicorn contra una lista de proxies incompleta
(`172.28.0.1`): la cadena real (`CF-Connecting-IP`, `X-Real-IP` y `X-Forwarded-For`) termina en
`127.0.0.1`, la dirección del túnel. La especificación `auditoria` ya exige usar las cabeceras
del proxy solo desde un par confiable; la implementación no la cumple y el administrador no puede
saber desde dónde ocurrió un evento.

Además, el detalle del evento muestra las claves técnicas crudas (`file_kind`,
`content_sha256`, `changed_fields`…) y no identifica con claridad qué recurso se creó o se
consultó: el identificador aparece recortado en la tabla y solo completo en el panel.

## What Changes

- Resolver la dirección del cliente con `CF-Connecting-IP`, `X-Real-IP` y `X-Forwarded-For`,
  descartando saltos de proxy, y aceptar esas cabeceras solo cuando la conexión venga de un par
  confiable (bucle local o red privada). Sin cabeceras válidas, se conserva la dirección de la
  conexión.
- Publicar el agente de usuario del evento en el listado de la bitácora para completar el origen.
- Completar el catálogo de acciones, módulos y campos de detalle, y organizar el panel en
  secciones: evento, recurso afectado, origen y contexto técnico.
- Mostrar el identificador completo del recurso con acción de copia, el tipo de actividad
  (consulta, creación, modificación, exportación o acceso denegado) y rotular la columna como
  «IP de origen».
- Ofrecer «Limpiar filtros» desde el estado vacío y resumir el volumen mostrado.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `auditoria`: origen real de la solicitud y detalle del recurso afectado.

## Impact

- `backend/app/audit/http.py`: resolución de la dirección del cliente y de las cabeceras de proxy.
- `backend/app/api/auditoria.py`: `user_agent` en la respuesta del listado.
- `backend/tests/test_audit_ip.py` (nuevo) y `backend/tests/test_auditoria_consulta.py`.
- `frontend/src/api/auditoria.ts`, `frontend/src/pages/admin/AuditoriaPage.tsx`,
  `frontend/src/pages/admin/AuditoriaTabla.tsx`, `frontend/src/pages/admin/etiquetas-evento.ts` y
  `frontend/src/test/auditoria-admin.test.tsx`.
- No cambia el esquema de la base ni el formato del CSV exportado (la IP sigue excluida).
