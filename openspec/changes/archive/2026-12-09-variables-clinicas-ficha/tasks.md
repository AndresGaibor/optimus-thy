# Tasks

## 1. Modelo y migración

- [x] 1.1 Añadir a `FichaClinica` las columnas `edad_anios`, `sexo`, `antecedente_familiar_cancer_tiroideo`, `composicion_nodulo`, `ecogenicidad`, `forma_nodulo`, `margenes_nodulo`, `focos_ecogenicos`, `tirads_puntaje`, `resultado_histopatologico` y `estado_malignidad`, y los checks de rango de edad y puntaje.
- [x] 1.2 Crear `backend/alembic/versions/0029_variables_clinicas_ficha.py` (`down_revision = "0028"`) con `upgrade` y `downgrade` simétricos.
- [x] 1.3 Verificación: `alembic upgrade head`, `alembic downgrade 0028`, `alembic upgrade head` contra la base de pruebas.

## 2. API de ficha

- [x] 2.1 Declarar las listas cerradas y los mapas de puntos ACR; ampliar `CAMPOS_EDITABLES` y `CAMPOS_DE_FICHA`.
- [x] 2.2 Ampliar `FichaCambio` con los campos editables nuevos (sin edad ni puntaje) y crear `FichaOut`; añadir `ficha` a `FichaEstadoOut`.
- [x] 2.3 Implementar `_opcion_admitida`, `_focos_admitidos`, `_puntaje_tirads`, `_edad_al_incluir` y `_validar_malignidad`; aplicarlos en `actualizar_ficha` antes del `flush`.
- [x] 2.4 Serializar listas y booleanos en `_instantanea` y devolver los valores en `_estado` con la edad derivada.
- [x] 2.5 Verificación: `pytest tests/test_ficha_historial.py tests/test_ficha_cierre.py tests/test_openapi.py`.

## 3. Contrato y tipos

- [x] 3.1 Exportar `contracts/openapi.json` y regenerar `frontend/src/api/schema.d.ts`.
- [x] 3.2 Comprobar que el contrato publica `FichaOut` y `FichaEstadoOut.ficha`.

## 4. Interfaz real

- [x] 4.1 Ampliar `frontend/src/api/fichas.ts` con los tipos generados y `actualizarFicha(casoId, cambios)`.
- [x] 4.2 Crear `FormularioFicha.tsx` con las secciones demográficas, laboratorio, ecografía, PAAF/Bethesda, resultado y diagnóstico; edad y puntaje en solo lectura.
- [x] 4.3 Integrar el formulario en `FichaCasoPanel` y `useEstadoFicha`, deshabilitado si la ficha está cerrada, con aviso de versión guardada y error del servidor.
- [x] 4.4 Añadir etiquetas de los campos nuevos a `DetalleVersionFicha`.
- [x] 4.5 Verificación: `bun run typecheck`, `bun run lint`, `bunx vitest run --project=app src/test/ficha-caso.test.tsx`.

## 5. Catálogo y cierre

- [x] 5.1 Actualizar las historias de `CasoPage` y los datos sintéticos con las variables nuevas.
- [x] 5.2 Ejecutar `bun run ui:check`, `bun run tamanos`, `bun run catalogo:build` y el build del frontend.
- [x] 5.3 Validar el change con `openspec validate --strict` y archivarlo.
