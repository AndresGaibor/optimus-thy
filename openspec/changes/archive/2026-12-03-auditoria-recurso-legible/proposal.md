# Proposal

## Why

La bitácora ya distingue el tipo de recurso y muestra su identificador, pero el identificador es
un UUID: ante un evento como «Creó un usuario» el administrador no sabe cuál usuario fue, y lo
mismo ocurre con un paciente, un caso, un documento o un dataset. Los detalles técnicos tampoco
traducen los códigos de campo modificados (`nombres`, `apellidos`, `tsh`…).

## What Changes

- Añadir a cada evento el nombre legible del recurso afectado, resuelto al consultar la bitácora:
  correo del usuario, seudónimo del paciente, código del caso, nombre del documento, nombre del
  dataset, nombre de la institución, rol, tipo y referencia de la solicitud de derechos, y el caso
  asociado para imágenes, consentimientos e inferencias.
- Resolver el nombre en lectura, sin copiar datos personales a la tabla `auditoria`: la bitácora
  sigue siendo inmutable y sus detalles siguen limitados a códigos y números.
- Aplicar el mismo filtro de institución a las consultas de nombres.
- Mostrar el nombre en la tabla y en el panel de detalle, junto al identificador completo.
- Traducir los códigos de campos modificados de pacientes y fichas en el panel.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

Ninguna: se añade un requisito a `auditoria`.

## Impact

- `backend/app/api/auditoria.py`: campo `entidad_etiqueta` y resolución por tipo de recurso.
- `backend/app/api/auditoria.py`: completa los recursos aceptados por el filtro (`AUTH`,
  `RIGHTS_REQUEST`).
- `backend/tests/test_auditoria_consulta.py`.
- `frontend/src/api/auditoria.ts`, `frontend/src/mocks/auditoria.ts`,
  `frontend/src/pages/admin/AuditoriaTabla.tsx`,
  `frontend/src/pages/admin/AuditoriaDetalle.tsx`,
  `frontend/src/pages/admin/etiquetas-detalle.ts` y
  `frontend/src/test/auditoria-admin.test.tsx`.
- No cambia el esquema de la base ni el CSV exportado.
