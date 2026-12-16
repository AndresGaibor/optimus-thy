# Proposal: p02-2-clinical-workspace-refinement

## Why

El espacio clínico de inferencia (`/medico/pacientes/:id/inferencia`) duplica tarjetas y metadatos
técnicos que no ayudan al médico a reconocer paciente, caso, ecografía, resultado y conclusión. El
visor muestra párrafos técnicos permanentes, no aprovecha el área disponible y confunde
disponibilidad con ausencia de archivo. La conclusión médica imprime tres UUID permanentes y su
estado no refleja de forma inequívoca la decisión registrada. Esto dificulta la lectura clínica y
oscurece los estados reales de correlación y disponibilidad.

## What Changes

- Barra de contexto única con código de paciente, caso y fecha, selector solo con varios casos,
  acciones «Abrir ficha» y «Cambiar paciente».
- Workspace de dos columnas: visor a la izquierda con «Subir ecografía» en el encabezado y tira de
  miniaturas solo con más de una imagen; inspector derecho con exactamente dos paneles («Resultado
  de IA» y «Conclusión médica»).
- El estado normal del trabajo se integra en la cabecera del resultado; los estados de
  preparación, trabajo activo, error, incertidumbre y resultado no verificado se componen
  explícitamente sin tarjeta instructiva permanente cuando ya existe un resultado verificado.
- Inspector único con fecha y versión una sola vez, historial solo con varios análisis, detección de
  duplicidad global/nódulo, copy clínico corto, puntuaciones sin reinterpretación, aviso de límites
  visible y detalles técnicos plegables con IDs completos, parámetros, disponibilidad de recursos y
  botones de copia accesibles.
- Visor con etiquetas clínicas cortas (Original, Hallazgos de IA y Superposición), Superposición
  preseleccionada cuando está disponible y Original como alternativa, sin vistas técnicas de
  Máscara y Contorno en el selector médico, sin selector inútil cuando solo hay Original, detalle
  de disponibilidad bajo demanda con motivos precisos, una sola acción «Ampliar visor» en la barra,
  lienzo proporcional que aprovecha el área útil sin recortar ni deformar evidencia, y transición
  anunciada al perder una representación.
- Conclusión médica sin UUID permanentes: estado legible, decisión «Aceptado / Corregido /
  Descartado», fecha, observaciones solo si existen, y verificación de contexto en el diálogo
  mediante referencias legibles con IDs completos accesibles en un detalle técnico expandible.
- Pruebas unitarias, de integración, E2E y capturas reales con Vite + MSW + Playwright sobre
  fixtures sintéticos; matriz de aceptación P02.2 de 56 criterios.
- P02.3: contexto siempre con código de paciente y caso seleccionado, acceso explícito «Ver
  identidad» reutilizando el diálogo autorizado P02.1 y limpieza al cambiar paciente, rol o sesión;
  historial desambiguado por etiqueta visible, segundos e instante parseado; salto visible a
  conclusión para escenarios complejos; lienzo que aprovecha altura en pantallas altas sin estirar
  imágenes pequeñas; búsqueda por nombre con partículas y nombres cortos solo junto a un término
  significativo. Cierre técnico: fixtures válidos alineados con la clasificación global y puntuación
  del contrato real de inferencia, con prueba de coherencia que separa los escenarios diseñados para
  datos inconsistentes; ruta MSW del listado compatible con `/pacientes` y `/api/pacientes`; validación
  completa del catálogo de componentes y matriz de aceptación con rutas verificadas contra el ZIP.

## Capabilities

### New Capabilities

- `experiencia-clinica-workspace`: jerarquía, copy, inspector, visor y conclusión del espacio
  clínico de inferencia.

### Modified Capabilities

- `inferencia-interfaz`: el contexto, la preparación y el resultado del espacio de inferencia
  adoptan la jerarquía y el copy de P02.2 sin cambiar permisos ni correlación.
- `visor-imagenes`: los controles, la disponibilidad, el lienzo y la ampliación del visor clínico
  adoptan las reglas de presentación y accesibilidad de P02.2.
- `decisiones-medicas`: la conclusión médica conserva registro, inmutabilidad y auditoría, y
  verifica el contexto en el diálogo con referencias legibles.

## Impact

Frontend de médico (`inferencia/`, `resultados/`, `ResultadoNodulo.tsx`, `conclusion/`), tokens CSS
del workspace, fixtures MSW clínicos, pruebas y E2E. No cambia contrato de API, predicciones, pesos,
reglas clínicas ni imágenes originales. Se integra en `main` sin ramas ni worktrees; no se publica
si `origin/main` dispara despliegue sin autorización.
