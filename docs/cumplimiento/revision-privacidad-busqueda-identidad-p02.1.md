# Revisión de privacidad y seguridad — P02.1 búsqueda clínica de identidad

- Fecha: 2026-12-15
- Base inspeccionada: `451e847` (merge P02); entrega P02 `33c23361`
- Ámbito: `optimus-thy-operativo`, rama de trabajo compartida; cambios P02.1
  separados en el diff de evidencia (no desplegados)
- Estado de producción: revisión independiente de seguridad realizada el
  2026-12-15 con hallazgos medios corregidos (sección 8); despliegue solicitado
  explícitamente por el responsable del proyecto ese día. La aprobación
  institucional formal del flujo clínico no consta en este documento.

## 1. Cambio evaluado

`POST /pacientes/buscar-identidad` permite a un clínico con permiso activo
`paciente.leer` localizar pacientes de su institución por nombre y apellidos o
por documento completo. Sustituye la limitación de `GET /pacientes?q=`, que
solo buscaba en el seudónimo. El listado general, el detalle, la investigación
y las exportaciones conservan el contrato seudonimizado.

La identidad sigue separada y cifrada en `identidades_paciente` (AES-256-GCM).
No se añadió migración, columna en claro, índice de nombres ni clave nueva.

## 2. Flujo y minimización

1. La interfaz exige acción explícita **Buscar** o **Enter**; teclear no llama
   a la API. Los tres modos son Nombre y apellidos (por defecto para rol
   clínico autorizado), Documento y Código interno.
2. Nombre exige al menos 3 caracteres útiles **en cada palabra**; documento
   validado como completo (5 a 20 caracteres alfanuméricos, espacios, puntos o
   guiones); código interno conserva el comportamiento actual de
   `GET /pacientes?q=`. Consultas con palabras de 1 o 2 letras, como `a e i`,
   se rechazan para impedir un volcado masivo por coincidencia de subcadena.
3. El backend valida el cuerpo, filtra primero por institución del usuario y
   estado de archivado (excluido por defecto; opcional con
   `incluir_archivados`), recorre solo identidades autorizadas en lotes de 200
   y descifra en memoria para comparar.
4. Nombre se normaliza con Unicode NFKD, sin marcas de tilde, en minúsculas y
   con espacios simples; las palabras deben coincidir con nombres/apellidos
   normalizados sin importar su orden. Documento exige igualdad con el documento
   canónico existente; una consulta parcial no enumera ni coincide.
5. El servidor cuenta coincidencias antes de paginar, ordena con desempate
   estable y no usa SQL `ILIKE` sobre AES-GCM. Si alcanza
   `BUSQUEDA_IDENTIDAD_LIMITE_REGISTROS` (5000 por defecto), devuelve
   `incompleta: true` y nunca un total falso ni una página aislada.
6. La respuesta mínima contiene solo `id`, `codigo`, `nombres`, `apellidos`,
   `documento_enmascarado` (últimos 4 caracteres), `total_casos` y
   `archivado_en`. Nunca contiene documento completo ni fecha de nacimiento.
   La fecha de nacimiento solo se muestra en el detalle explícito de identidad
   autorizado (`GET /pacientes/{id}/identidad`).
7. La búsqueda por identidad no se ofrece en el listado general de resultados
   como directorio: en Resultados se usa el mismo selector para elegir paciente
   y filtrar por UUID. Al abrir un homónimo en Pacientes o en el selector de IA
   se exige verificación de identidad antes de continuar; no hay selección
   automática.
8. X/Limpiar borra consulta y resultados identificados y vuelve al listado
   inicial. El texto de identidad no se guarda en URL, `localStorage`,
   `sessionStorage`, telemetría ni estados persistidos.
9. Respuestas tardías se descartan con un contador de solicitud; cambiar de
   modo, consulta, rol, permisos o cerrar sesión limpia los resultados
   identificados. Las peticiones usan `POST` con el cuerpo fuera de la URL.

## 3. Controles de autorización y auditoría

- `requiere_permiso("paciente.leer")` con sesión y rol activos; admin,
  investigador, permiso revocado y usuario sin sesión reciben 403/401 sin PII
  (pruebas de API, no solo UI).
- Otra institución recibe el mismo 200 vacío que una búsqueda inexistente; no
  se revela existencia fuera del ámbito autorizado. Los filtros de institución
  y archivado ocurren antes de descifrar.
- `PATIENTS.PATIENT_IDENTITY_SEARCH` se audita siempre, incluido cero
  resultados, con solo `request_type` (`nombre` o `documento`) y
  `resource_count` (total de coincidencias encontradas, incluso si la página
  solicitada queda fuera de rango); no guarda consulta, nombres, documento ni
  fecha de nacimiento. Cada página con coincidencias entregadas deja un
  `PATIENTS.PII_REVEAL` agrupado con `resource_count` y `resource_ids` (UUID
  separados por `+`), sin PII ni una fila de auditoría por paciente.
- Respuesta con `Cache-Control: no-store`. El servicio no registra la consulta
  ni PII en logs; el cuerpo de la petición no se escribe en bitácora, URL ni
  almacenamiento del navegador.
- Cupo específico por usuario e institución:
  `BUSQUEDA_IDENTIDAD_POR_MINUTO=30` por defecto, además del límite global, con
  `429` y `Retry-After`. Prueba con límite 2 confirma que otro usuario mantiene
  su propio cupo.
- Cupo de concurrencia por proceso: `BUSQUEDA_IDENTIDAD_CONCURRENTES=2` por
  defecto; si ambas búsquedas están en curso, la siguiente recibe `429` con
  `Retry-After` en lugar de multiplicar descifrado y CPU.

## 4. Límites y mediciones

Medición reproducida el 2026-12-15 con PostgreSQL 16-alpine en contenedor
aislado, backend FastAPI por `TestClient`, host arm64, datos 100 % sintéticos.
La medición incluye consulta ORM, descifrado AES-GCM en memoria, comparación y
serialización; no incluye la siembra de datos ni una red real. Es una referencia
de ingeniería, **no un SLA**.

| Volumen sintético | Consulta | Coincidencias | Latencia medida |
| --- | --- | --- | --- |
| 485 | `paciente` (página 1, límite 20) | 484 | 166.6 ms |
| 2000 | `paciente` (página 1, límite 20) | 1999 | 339.0 ms |
| 2000 | `PRUEBA ANDRÉS` (objetivo) | 1 | 176.5 ms |

Evidencia: `pruebas/backend-b15-latencia.txt` y
`backend/tests/test_busqueda_identidad_pacientes.py` (pruebas B05 y B15);
el resumen de la entrega y el índice de archivos están en `RESUMEN.md` y
`manifiesto.json` del ZIP de evidencias.
Interpretación:

- El costo crece con el número de identidades autorizadas de la institución
  porque no hay índice de nombres; el tope operativo de 5000 y los lotes de 200
  acotan el trabajo y la memoria por solicitud.
- El cupo específico de 30/minuto por usuario e institución, el semáforo de
  concurrencia, el límite global y la auditoría agrupada reducen la capacidad
  de enumeración y amplificación masiva, pero el limitador es por proceso: en un
  despliegue con varios workers o réplicas no sustituye un límite del borde ni
  un WAF.
- No se añadió índice ciego HMAC en esta fase. Si el volumen institucional real
  crece por encima del rango medido, debe evaluarse un índice ciego con clave
  separada, ámbito institucional, rotación y migración/backfill probados, o un
  servicio de búsqueda separado; no se promete un SLA no medido.

## 5. Riesgos residuales y recomendaciones

| Riesgo | Control actual | Recomendación antes de producción |
| --- | --- | --- |
| Costo lineal y latencia creciente con volumen institucional | Tope 5000, lotes 200, aviso `incompleta`, cupo 30/min | Medir con volumen real representativo y monitorear latencia/errores; evaluar índice ciego o búsqueda separada si crece |
| Enumeración o consultas masivas | Acción explícita, mínimo de 3 caracteres, documento exacto, rate limit por usuario/institución, auditoría | Añadir límite del borde/API gateway compartido entre réplicas y alertas de abuso |
| Acceso a cualquier paciente de la institución sin relación asistencial individual | Autorización clínica e institución; no se inventa una relación médico-paciente | Validación y aprobación institucional del alcance y del procedimiento de acceso; considerar asignación como fase separada |
| PII en cliente, red o logs | POST sin query string, sin almacenamiento local, `no-store`, logs y auditoría sin valores sensibles | Confirmar TLS obligatorio, política CSP y retención de logs en el entorno desplegado; excluir cuerpo de APM |
| Respuestas tardías o cambio de contexto | Contador de solicitud y limpieza por modo, sesión, rol y permisos; pruebas B10 | Mantener pruebas de regresión al modificar el hook o el selector |
| Limitador por proceso | Cupo específico y global en memoria | Configurar límite equivalente en el proxy/entrada y revisar ADR-021 |

## 6. Evidencia de aceptación B01–B15

Las capturas y HTML usan exclusivamente fixtures sintéticos del frontend con
MSW local; no hay conexión a producción ni datos reales. Los valores como
`Andrés Prueba`, `0601234567`, `AB-12345` y las fechas de ejemplo están
rotulados como sintéticos en `frontend/src/mocks/pacientes-identidad.ts`.
El HTML estático revisado no contiene `fecha_nacimiento` ni fechas de
nacimiento de pacientes.

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| B01 nombre «Andrés Prueba», `andres` y `PRUEBA ANDRÉS` | PASS | `test_b01_nombre_sin_tildes_mayusculas_y_sin_orden`; prueba UI de búsqueda |
| B02 documento completo canónico; parcial no enumera | PASS | `test_b02_documento_completo_canonico_y_parcial_sin_enumerar`; validación UI y API |
| B03 código interno sigue funcionando sin identidad | PASS | `test_b03_codigo_interno_sigue_buscando_sin_identidad`; mocks y selector |
| B04 homónimos distinguidos, sin selección automática, detalle autorizado | PASS | `test_b04_homonimos_se_distinguen_y_no_revelan_identidad_completa`; pruebas UI de homónimos en Pacientes y selector IA |
| B05 coincidencia fuera de la primera página de 485; total, orden y paginación | PASS | `test_b05_485_registros_encuentra_ultimo_lote_y_pagina_con_total_real` |
| B06 archivados excluidos por defecto y disponibles con filtro | PASS | `test_b06_archivados_excluidos_por_defecto_y_con_filtro`; captura de archivados |
| B07 autorización clínica, denegación admin/investigador, revocado, sin sesión y otra institución | PASS | `test_b07_admin_e_investigador_no_buscan_identidades` (parametrizado), `test_b07_permiso_revocado_deja_de_buscar`, `test_b07_sin_sesion_rechaza_busqueda_sin_pii`, `test_b07_otra_institucion_no_revela_existencia`; captura sin permiso |
| B08 red, respuesta, logs, auditoría, URL, almacenamiento y caché sin PII; no-store; rate limit y concurrencia | PASS | `test_b08_respuesta_minima_no_store_auditoria_y_logs_sin_pii`, `test_b08_cero_resultados_tambien_audita_sin_pii`, `test_b08_desplazamiento_fuera_de_rango_audita_total_sin_pii_reveal`, `test_b08_rate_limit_especifico_por_usuario_y_retry_after`; e2e de orígenes locales, URL sin PII y HTML; inspección estática de almacenamiento en `pruebas/inspeccion-almacenamiento.txt` (sin inspección runtime de storage) |
| B09 consulta vacía/corta inválida y estados distintos de carga, vacío, error y recuperación | PASS | `test_b09_consulta_invalida_no_devuelve_identidades` (13 casos, incluidos `a b c`, `a e i`, `ñ ñ ñ`); pruebas UI de validación, vacío, error y reintento; capturas |
| B10 respuestas A/B invertidas, cambio de modo/rol y cierre de sesión | PASS | Pruebas UI `cambiar de modo o limpiar descarta resultados identificados anteriores`, `descarta respuestas fuera de orden al cambiar la consulta` y `cambiar de rol o cerrar sesión limpia los resultados identificados`; contador de solicitud y limpieza por clave de sesión |
| B11 Pacientes, selector IA y filtro Resultados con el mismo comportamiento; UUID sin nombre | PASS | Pruebas UI de Pacientes y selector IA; escenario Playwright de selector en Resultados y verificación `B11-resultados-uuid` del manifiesto |
| B12 contratos seudonimizados, investigación, exportaciones y trazabilidad | PASS | `test_b12_listado_y_detalle_siguen_seudonimizados`; `test_openapi.py`; contrato regenerado (`contracts/openapi.json` y `frontend/src/api/schema.d.ts`); sin cambios en investigación/exportaciones |
| B13 pruebas objetivo backend/frontend, typecheck, lint, gates UI, build, autorización y contrato | PASS | Backend: ruff format/check, mypy, 32 pruebas en `test_busqueda_identidad_pacientes.py` + `test_openapi.py` con PostgreSQL aislado, y 2 pruebas B05/B15 con latencia; frontend: typecheck, lint con 0 errores, `ui:check`, `tamanos`, prettier de archivos P02.1, suite completa `bun run test` 70 archivos / 591 pruebas en verde antes del ajuste de tipo final, y pruebas afectadas 2 archivos / 11 pruebas en verde tras el ajuste; `bun run build` verificado; historia `PacientesPage.stories.tsx` en Storybook 11/11 en verde (`pruebas/storybook-pacientes.txt`). Logs en `pruebas/` |
| B14 Playwright con fixtures sintéticos, 1366×768 y 1440×900, claro/oscuro y teclado | PASS | Script `frontend/e2e/p02.1-aceptacion.ts`; `visual/after/visual-manifest.json`: 37/37 verificaciones, 42 capturas después, 2 antes, 3 revisiones axe sin violaciones, 0 errores de consola, 11 HTML sin fecha de nacimiento; capturas revisadas visualmente; datos 100 % sintéticos |
| B15 medir con 485 y volumen mayor sintético; límites y protección contra consultas masivas | PASS | Pruebas B05/B15; `pruebas/backend-b15-latencia.txt`; tabla de latencias y límites en la sección 4; sin SLA no medido |

## 7. Aprobación requerida antes de producción

Pendiente y **no concedida** en este documento:

1. Revisión independiente de seguridad del flujo `POST /pacientes/buscar-identidad`,
   del limitador por proceso y de la exposición de PII en red/almacenamiento.
2. Aprobación del responsable institucional del acceso clínico por institución
   y de la política de uso (sin relación médico-paciente individual inventada).
3. Verificación en el entorno de despliegue de TLS, cabeceras `no-store`,
   límites de borde, logs sin cuerpos sensibles y monitoreo de latencia/abuso.

Hasta entonces, P02.1 se considera verificado técnicamente y **bloqueado para
producción**. No se realizó despliegue ni se modificó la evidencia clínica.

## 8. Revisión independiente y correcciones (2026-12-15)

Revisión estática independiente del parche P02.1: sin fallo crítico de
autorización ni de aislamiento institucional. Hallazgos medios corregidos:

- **Enumeración por palabras cortas:** la API y la interfaz exigen al menos 3
  caracteres útiles por palabra; se rechazan `a b c`, `a e i` y `ñ ñ ñ`.
- **Auditoría de paginación:** el evento de búsqueda registra el total de
  coincidencias, incluso si `desplazamiento` deja la página vacía; prueba
  `test_b08_desplazamiento_fuera_de_rango_audita_total_sin_pii_reveal`.
- **Amplificación de auditoría:** un único `PII_REVEAL` por página entregada con
  `resource_count` y `resource_ids`, en vez de una fila por paciente.
- **Consumo concurrente:** semáforo por proceso con
  `BUSQUEDA_IDENTIDAD_CONCURRENTES=2` y `429` con `Retry-After` cuando no hay
  cupo.
- **Trazabilidad y documentación:** etiquetas de auditoría para
  `PATIENT_IDENTITY_SEARCH`, prueba de `401` sin sesión y aclaración de que la
  inspección de almacenamiento fue estática.

Riesgo residual: limitadores en memoria por proceso, ausencia de índice ciego y
aprobación institucional formal del alcance clínico; el despliegue del
2026-12-15 se realizó por solicitud explícita del responsable del proyecto.
