# Tasks

## 1. Nombre del recurso en la API

- [x] 1.1 Añadir `entidad_etiqueta` a la respuesta del listado y resolverlo por tipo de recurso
  con consultas por lote y filtro de institución.
- [x] 1.2 Completar los recursos aceptados por el filtro (`AUTH`, `RIGHTS_REQUEST`).

## 2. Prueba del backend

- [x] 2.1 Cubrir con una prueba que un evento de creación de usuario devuelve su correo y que un
  evento sin recurso existente devuelve el nombre vacío.

## 3. Interfaz

- [x] 3.1 Mostrar el nombre del recurso en la tabla, conservando el UUID abreviado como respaldo.
- [x] 3.2 Mostrar el nombre en el panel junto al identificador completo copiable.
- [x] 3.3 Traducir los códigos de campos modificados de pacientes y fichas.

## 4. Cierre

- [x] 4.1 `cd backend && ruff format --check . && ruff check . && mypy app && pytest
  tests/test_auditoria_consulta.py`.
- [x] 4.2 `cd frontend && bun run typecheck && bunx vitest run --project=app
  src/test/auditoria-admin.test.tsx`.
- [x] 4.3 Desplegar y comprobar en el dominio público que un evento de usuario muestra su correo.
