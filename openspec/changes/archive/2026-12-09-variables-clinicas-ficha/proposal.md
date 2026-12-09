# Proposal

## Why

La ficha clínica del caso registra hoy laboratorio (TSH, T3, T4), tamaño de nódulo, lateralidad, TI-RADS, Bethesda, CIE-10 y tipo de consulta. El protocolo de la tesis exige además variables demográficas (edad, sexo, antecedente familiar de cáncer tiroideo), las cinco características ecográficas ACR (composición, ecogenicidad, forma, márgenes y focos ecogénicos), el puntaje ACR TI-RADS y el estado de malignidad. Sin ellas el conjunto de datos no permite la comparación por cohorte ni la auditoría de la predicción (RF-CLI-11). Además, la interfaz real solo permite cerrar y reabrir la ficha y ver su historial: no hay formulario para registrar sus valores contra la API.

## What Changes

- Se amplía `fichas_clinicas` con `edad_anios`, `sexo`, `antecedente_familiar_cancer_tiroideo`, `composicion_nodulo`, `ecogenicidad`, `forma_nodulo`, `margenes_nodulo`, `focos_ecogenicos`, `tirads_puntaje`, `resultado_histopatologico` y `estado_malignidad`, con migración y restricciones de rango.
- `GET /casos/{caso_id}/ficha` devuelve, además del estado de cierre, los valores de la ficha (`ficha`), para que la interfaz real pueda editarlos.
- `PATCH /casos/{caso_id}/ficha` valida las categorías cerradas y los focos ecogénicos, deriva la edad desde la fecha de nacimiento y la fecha del caso, calcula el puntaje ACR y exige referencia diagnóstica suficiente para el estado de malignidad.
- La interfaz real de la pestaña «Ficha» del caso incorpora el formulario con las variables nuevas, muestra edad y puntaje en solo lectura y mantiene el cierre, la reapertura y el historial.
- El historial de versiones muestra las etiquetas y los valores de los campos nuevos.

## Capabilities

### New Capabilities
- `ficha-clinica`: registro, validación, derivación, versionado y edición de las variables clínicas y demográficas de la ficha del caso.

### Modified Capabilities

Ninguna.

## Impact

- Backend: `backend/app/models/fichas.py`, `backend/app/api/fichas.py`, `backend/alembic/versions/0029_variables_clinicas_ficha.py`, `backend/tests/test_ficha_historial.py`, `backend/tests/test_openapi.py`.
- Contrato: `contracts/openapi.json` y `frontend/src/api/schema.d.ts`.
- Frontend: `frontend/src/api/fichas.ts`, `frontend/src/pages/medico/FichaCasoPanel.tsx`, nuevo `frontend/src/pages/medico/FormularioFicha.tsx`, `frontend/src/pages/medico/useEstadoFicha.ts`, `frontend/src/pages/medico/DetalleVersionFicha.tsx`, pruebas y catálogo.
- Migración nueva sobre producción; sin dependencias nuevas.
