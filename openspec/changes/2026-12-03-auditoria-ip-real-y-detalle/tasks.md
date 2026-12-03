# Tasks

## 1. Origen real de la solicitud

- [ ] 1.1 Escribir `backend/tests/test_audit_ip.py` con los casos de `CF-Connecting-IP`,
  `X-Real-IP`, cadena `X-Forwarded-For`, par no confiable y cabeceras inválidas.
- [ ] 1.2 Resolver la dirección del cliente en `backend/app/audit/http.py` usando las cabeceras
  solo desde bucle local o red privada, descartando saltos de proxy.
- [ ] 1.3 Verificación: `cd backend && pytest tests/test_audit_ip.py tests/test_audit.py
  tests/test_auditoria_consulta.py`.

## 2. Detalle del recurso en la respuesta

- [ ] 2.1 Añadir `user_agent` a `EventoAuditoriaOut` y al listado, sin cambiar el CSV.
- [ ] 2.2 Cubrir con una prueba que el listado devuelve la IP del cliente y el agente de usuario.

## 3. Detalle y lectura de la bitácora en la interfaz

- [ ] 3.1 Completar el catálogo de acciones, módulos, recursos y campos de detalle.
- [ ] 3.2 Rotular la columna como «IP de origen» y mostrar el identificador completo del recurso
  con acción de copia en el panel.
- [ ] 3.3 Organizar el panel en secciones y mostrar el tipo de actividad del evento.
- [ ] 3.4 Ofrecer «Limpiar filtros» desde el estado vacío.
- [ ] 3.5 Verificación: `cd frontend && bunx vitest run --project=app
  src/test/auditoria-admin.test.tsx` y `bun run typecheck`.

## 4. Cierre

- [ ] 4.1 `cd backend && ruff format --check . && ruff check . && mypy app`.
- [ ] 4.2 `cd frontend && bun run lint && bun run format:check && bun run typecheck`.
- [ ] 4.3 Desplegar el release y comprobar que un evento generado desde el dominio público
  registra la IP pública del cliente.
