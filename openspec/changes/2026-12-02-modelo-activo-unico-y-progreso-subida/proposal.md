# Proposal

## Why

La pantalla de modelos de IA muestra hoy dos versiones activas a la vez (`optimus-thy 1.1` e
`idi-086 v1-prueba`) y el sistema no impide que eso vuelva a ocurrir: la unicidad solo se
mantiene en el código del endpoint de activación, que se puede saltar por una carrera entre dos
activaciones o por una escritura directa. La especificación `modelos-ia` ya exige «Una sola
versión activa», así que la base de datos es el lugar donde ese invariante debe quedar garantizado.

Por otro lado, la subida de un paquete de ~400 MB solo informa del avance de la transferencia por
trozos. Una vez enviado el último fragmento, el diálogo queda en «Procesando y validando el
paquete…» sin ninguna señal durante los minutos que el servidor tarda en ensamblar el ZIP,
extraer los tres pesos y calcular sus hashes: el administrador no sabe si la operación avanza o si
se quedó colgada.

## What Changes

- Añadir una migración que repare el estado heredado (conserva activa la versión más reciente) y
  que impida con un índice único parcial que dos versiones queden activas a la vez.
- Endurecer la activación: la baja de las demás versiones y el alta de la elegida pasan en una
  sola transacción y un conflicto de unicidad se responde como error de estado, no como fallo
  genérico.
- Publicar el avance del procesamiento en el servidor: el ensamblado, la extracción de los pesos
  y el registro de la versión escriben un estado consultable mientras dura la operación.
- Consultar ese estado desde el diálogo de subida para mostrar el porcentaje real del
  procesamiento, con la barra de progreso por trozos como avance previo.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `modelos-ia`: unicidad de la versión activa garantizada en la base de datos y progreso real del
  procesamiento de la subida.

## Impact

- `backend/alembic/versions/0028_modelo_activo_unico.py` (nuevo): reparación del estado heredado e
  índice único parcial sobre `modelos_ia.activo`.
- `backend/app/api/modelos_ia.py`: estado de progreso de la subida, escritura de progreso durante el
  ensamblado y la extracción, y manejo del conflicto de unicidad en la activación.
- `frontend/src/api/modelos.ts`, `frontend/src/pages/admin/useSubidaModelo.ts` y
  `frontend/src/pages/admin/ProgresoSubida.tsx`: consulta del estado de progreso y barra de
  progreso real durante el procesamiento.
- Pruebas del backend (`backend/tests/test_modelos_ia.py`) y del frontend
  (`frontend/src/test/modelos-ia.test.tsx`). No cambia el resto del contrato de la API.
