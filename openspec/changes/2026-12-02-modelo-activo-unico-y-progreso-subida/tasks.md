# Tasks

## 1. Unicidad del modelo activo en la base de datos

- [ ] 1.1 Crear `backend/alembic/versions/0028_modelo_activo_unico.py` que desactive todas las
  versiones activas salvo la más reciente y cree un índice único parcial sobre `modelos_ia.activo`.
- [ ] 1.2 Declarar el mismo índice en el modelo `ModeloIA` para que el esquema declarado y el
  migrado coincidan.
- [ ] 1.3 Verificación: `cd backend && pytest tests/test_modelos_ia.py` (con `TEST_DATABASE_URL`
  apuntando a la base de pruebas) y `alembic upgrade head` sin error.

## 2. Activación coherente con el invariante

- [ ] 2.1 Dejar la baja de las demás versiones y el alta de la elegida en una sola transacción y
  tratar el conflicto de unicidad como error de estado (`409`) con motivo legible.
- [ ] 2.2 Cubrir con una prueba que intente dejar dos versiones activas y verifique el rechazo.

## 3. Progreso del procesamiento en el servidor

- [ ] 3.1 Escribir el estado de la subida (etapa y porcentaje) al ensamblar el ZIP, extraer los tres
  pesos y registrar la versión.
- [ ] 3.2 Publicar `GET /modelos-ia/paquetes/{subida_id}/estado` con etapa, porcentaje y detalle;
  responder `404` si la subida no existe.
- [ ] 3.3 Cubrir con una prueba que consulta el estado durante el procesamiento y con otra que
  consulta una subida inexistente.

## 4. Progreso real en el diálogo de subida

- [ ] 4.1 Consultar el estado de la subida mientras el servidor procesa el paquete y reenviar el
  porcentaje al diálogo.
- [ ] 4.2 Mostrar la barra de progreso con el porcentaje real del servidor y su detalle, con el
  giro actual como reserva cuando el servidor aún no informa.
- [ ] 4.3 Verificación: `cd frontend && bunx vitest run --project=app src/test/modelos-ia.test.tsx`
  y `bun run typecheck`.
