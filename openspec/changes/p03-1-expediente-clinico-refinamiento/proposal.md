# Proposal: p03-1-expediente-clinico-refinamiento

## Why

P03 quedó funcional, pero la revisión de uso y de integridad identificó fricciones: encabezado
demasiado alto, acceso a la identidad poco visible, formulario largo sin secciones plegables,
errores de validación sin llevar al campo, exportación compitiendo con acciones principales,
conclusión médica fuera del primer viewport, reconciliación decimal sensible al formato, estados
inciertos de consentimiento que se pierden al reabrir el diálogo y cierre de ficha sin control de
versión concurrente. Además, las capturas P03 repetían nombres de archivo y el cálculo TI-RADS
discrepante con el protocolo sigue pendiente de validación clínica.

## What Changes

- Compactar el encabezado del caso con contexto clínico completo, acción visible de identidad
  autorizada y resumen integrado.
- Reutilizar `Disclosure` para cuatro secciones independientes de la ficha, conservar el borrador,
  mantener visible guardar/estado pendiente, abrir la sección con error y enfocar el primer campo
  inválido; navegar entre secciones sin mutar valores ni solicitar red.
- Trasladar la exportación del paciente al menú de acciones secundarias conservando permiso,
  confirmación y auditoría. Añadir acceso directo a la conclusión médica desde Resultados del caso
  reutilizando `ConclusionSeleccionada` de P02.3.
- Robustecer `GuardiaFicha` en atrás/adelante/cancelación reiterada, reconciliación normalizada de
  decimales/nulos/listas y conflictos concurrentes; conservar incertidumbre de consentimiento al
  cerrar y reabrir el diálogo hasta reconciliar; rechazar cierre/reapertura con versión obsoleta.
- Mantener P03-B19 bloqueado clínico, documentar medidas de protección, añadir una propuesta
  versionada y probada de la regla del protocolo sin activarla ni recalcular fichas históricas.
- Corregir nombres duplicados de capturas, ampliar pruebas/E2E y entregar evidencia completa.

## Capabilities

### New Capabilities

- Ninguna capacidad nueva; refinamiento de `expediente-clinico-operativo` y `decisiones-medicas`.

### Modified Capabilities

- `expediente-clinico-operativo`: encabezado, ficha plegable, exportación secundaria, guardia,
  reconciliación, consentimiento incierto, cierre concurrente y régimen TI-RADS documentado.
- `decisiones-medicas`: acceso directo a la conclusión aprobada desde Resultados del caso.

## Impact

Frontend médico (`pages/medico/`), cliente de fichas, `Disclosure` (compatibilidad hacia atrás),
API de cierre/reapertura con `version_esperada` opcional, módulo de propuesta TI-RADS sin activar,
pruebas, fixture/e2e y OpenSpec. No se modifica el algoritmo TI-RADS vigente, no se recalculan
fichas históricas, no se altera la inferencia clínica ni se despliega producción.
