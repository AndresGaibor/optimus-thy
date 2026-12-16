# Tasks

## 1. Diagnóstico y línea base

- [x] 1.1 Leer el paquete P02.2 y verificar el estado actual de P02.1/P02.2 en `main`.
- [x] 1.2 Capturar línea base real con Vite + MSW + Playwright en `frontend/test-results/p02.2/antes`.
- [x] 1.3 Registrar mediciones DOM de contexto, lienzo, imagen, inspector y conclusión antes/después
  (`frontend/test-results/p02.2/antes/mediciones.json`, `after/capturas.json`).

## 2. Jerarquía, layout y contexto (01)

- [x] 2.1 Barra de contexto única con código de paciente, caso, fecha, selector solo con varios casos
  y acciones «Abrir ficha» y «Cambiar paciente»; «Código no disponible» si falta código.
- [x] 2.2 «Subir ecografía» en el encabezado de la sección con permiso `imagen.cargar` y sin bloqueo;
  tira de miniaturas solo con más de una ecografía.
- [x] 2.3 Eliminar la tarjeta instructiva permanente cuando existe resultado verificado sin trabajo
  activo; integrar estado en la cabecera del resultado y componer estados reales.
- [x] 2.4 Inspector derecho con dos paneles: «Resultado de IA» y «Conclusión médica».
- [x] 2.5 Ajustar CSS responsivo (dos columnas por contenedor >= 900 px, sin overflow) y validar
  1366x768, 1440x900, 1920x1080, claro/oscuro, zoom 200 % y 320 px.
- [x] 2.6 Verificación: `cd frontend && bun run typecheck` y capturas Playwright reales.

## 3. Visor, disponibilidad y lienzo (02)

- [x] 3.1 Etiquetas clínicas cortas «Original», «Hallazgos de IA» y «Superposición», con
  Superposición por defecto y Original como alternativa; sin Máscara ni Contorno en el selector.
- [x] 3.2 Solo Original: texto + «Otras vistas no disponibles»; múltiples: selector «Vista» +
  «Disponibilidad de vistas»; motivos precisos en divulgación, sin párrafo concatenado.
- [x] 3.3 Fallback a Original con anuncio único; error explícito si Original falta; nunca sustituir
  original por otro recurso.
- [x] 3.4 Toggle de cajas solo en Hallazgos con geometría verificada; copy de superposición según
  regla; footer correcto y sin geometría repetida.
- [x] 3.5 Barra del visor con «Ampliar visor» único; lienzo proporcional que aprovecha el espacio sin
  recortar ni deformar (retrato, apaisado, cuadrado); reintento diferenciado original/derivado.
- [x] 3.6 Verificación: `cd frontend && bunx vitest run --project=app src/test/resultado-artefactos.test.tsx src/test/resultados-visor.test.tsx` y capturas de los cinco estados.

## 4. Inspector, detalles técnicos, conclusión y copy (03)

- [x] 4.1 `ResultadoNodulo` en composición plana sin tarjeta anidada; fecha y versión una vez;
  historial solo con varios análisis con fecha/modelo/etiqueta «Más reciente» y desambiguación.
- [x] 4.2 Duplicidad global/nódulo, diferencias explícitas, sin nódulos con copy obligatorio, clase
  desconocida «Sin clasificar», puntuaciones 0/1/nulas, aviso de límites visible.
- [x] 4.3 `DetalleTecnico` con `aria-expanded`, `aria-controls`, foco visible, IDs completos, copia
  accesible, parámetros y disponibilidad sin URLs firmadas.
- [x] 4.4 `ResultadoConclusion` sin UUID permanentes: estados, decisión mapeada, fecha,
  observaciones solo si existen, una acción y copy obligatorio.
- [x] 4.5 Diálogo de conclusión con referencias legibles y detalle técnico expandible con UUID
  completos; confirmación conserva contexto antes de escribir.
- [x] 4.6 Verificación: `cd frontend && bunx vitest run --project=app src/test/conclusion-medica.test.tsx src/test/inferencia-paciente.test.tsx src/test/resultados-visor.test.tsx`.

## 5. Fixtures, pruebas y evidencia

- [x] 5.1 Ampliar fixtures MSW sintéticos: original único, sin conclusión/pendiente, notas largas,
  todos los artefactos, múltiples nódulos, historial con fechas iguales, sin nódulos, desconocido,
  parciales/nulos/0/1, divergencia global/nódulo, geometría ausente/incompatible, original ausente,
  derivado ausente, error/cargando/encolado incierto, sin permiso.
- [x] 5.2 Actualizar pruebas unitarias e integración afectadas y añadir aserciones semánticas.
- [x] 5.3 E2E Playwright autónomo sin Storybook: capturas antes/después, viewports, temas, zoom,
  teclado, axe y mediciones DOM; abrir capturas nuevas y revisar.
- [x] 5.4 Gates: `bun run lint`, `bun run format:check`, `bun run typecheck`, `bun run test`,
  `bun run ui:check`, `bun run tamanos`, `bun run build`, `bun run catalogo:test`.
- [x] 5.5 Revisión de criterios UX/QA y corrección de hallazgos (heading order en inspector y copy de
  estado vacío en historia); pruebas de seguridad omitidas por instrucción explícita del usuario
  durante el cierre.

## 6. Integración P02.1, cierre y entrega

- [x] 6.1 Integrar slice P02.1 del agente (backend/frontend/contrato); revisar autorización,
  auditoría, no-store, rate limit, sin PII en logs/URL/almacenamiento y pruebas B01–B15.
- [x] 6.2 OpenSpec validado (`openspec validate p02-2-clinical-workspace-refinement --strict`).
- [x] 6.3 Matriz P02.2 de 56 criterios cumplimentada y matriz B01–B15 de P02.1.
- [x] 6.4 Commit en `main` local (sin ramas/PR/worktrees) y verificar si `origin/main` dispara
  despliegue; no publicar sin autorización.
- [x] 6.5 Empaquetar `OPTIMUS-THY-P02.2-DELIVERY-<sha>.zip`, transferir a `~/Downloads/RPT/` del
  MacBook y verificar SHA-256 en ambos extremos.

## 7. Ajustes finales P02.3

- [x] 7.1 Contexto con código de paciente y caso seleccionado, «Ver identidad» autorizado reutilizando
  el diálogo P02.1 y limpieza al cambiar paciente, rol o sesión.
- [x] 7.2 Historial con etiquetas humanas, segundos para mismo minuto, timestamps equivalentes
  desambiguados por referencia corta e ID exacto en `value`; «Más reciente» por instante parseado.
- [x] 7.3 Salto visible a conclusión, controles de disponibilidad diferenciados con chevron y lienzo
  proporcional que no estira imágenes pequeñas y usa altura extra en pantallas altas.
- [x] 7.4 Búsqueda por nombre con partículas/nombres cortos sujetos a un término significativo,
  criterio alineado en frontend y backend y mensajes actualizados.
- [x] 7.5 Pruebas focalizadas, E2E Vite + MSW + Playwright con evidencia E01–E12, matriz y
  regeneración de capturas P02.1 en los tres puntos de entrada.
- [x] 7.6 Commit selectivo local en `main`, empaquetado P02.3 y transferencia SSH con SHA-256.

## 8. Cierre técnico P02.3

- [x] 8.1 Alinear los fixtures válidos con la clasificación global y la puntuación de
  `_resultado` de `backend/app/jobs/manejadores.py`: `inf-complejo-1` maligno/0.8,
  `inf-complejo-2` y `inf-h-*` 0.7, `inf-art-1` maligno/0.78, `inf-art-2` y `inf-fuera` 0.9.
- [x] 8.2 Añadir `src/test/coherencia-fixtures.test.ts` y separar expresamente los escenarios de
  datos inconsistentes (`inf-desc`, `inf-punt`, `inf-parcial`, `inf-div`).
- [x] 8.3 Corregir la ruta MSW `/pacientes` sin prefijo `/api` y cerrar la validación completa del
  catálogo: `bun run catalogo:test` (103 archivos, 370 pruebas PASS).
- [x] 8.4 Corregir las rutas de evidencia de la matriz P02.3 para que coincidan con archivos reales
  del ZIP y verificar cada referencia.
- [x] 8.5 Ejecutar pruebas afectadas y regenerar únicamente las capturas P02.3 afectadas por los
  fixtures; actualizar logs y evidencia.
- [x] 8.6 Validar OpenSpec con `--strict` y registrar commit local en `main` sin push ni despliegue.
