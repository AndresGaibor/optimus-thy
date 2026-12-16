# Proposal: p03-expediente-clinico-operativo

## Why

El expediente del caso presenta pérdida potencial de borradores de la ficha clínica, creación de
casos sin idempotencia ni navegación por ID exacto, duplicación de contexto en el encabezado,
entradas divergentes al análisis de IA, estados de ecografías ambiguos, consentimiento con valores
por defecto no confirmados y una cronología que elimina eventos distintos al agrupar por texto.
La ficha muestra un puntaje TI-RADS guardado como si fuera vigente durante la edición y existe una
discrepancia de cálculo de focos ecogénicos que requiere validación clínica antes de modificarse.

## What Changes

- P03-A: detalle del paciente con acción primaria «Nuevo caso», creación idempotente por clave,
  navegación al ID exacto devuelto, reconciliación ante respuesta incierta y lista de casos recientes.
- P03-A: encabezado del caso consolidado, sin duplicar paciente/caso ni fecha; pestañas existentes
  conservadas con rutas profundas; contadores con destino real o retirados; exportación del paciente
  separada en diálogo con alcance y confirmación.
- P03-B: ficha clínica con borrador y baseline elevados a contexto por caso, guardia de salida y
  between-pages con «Seguir editando / Descartar cambios / Guardar y continuar», cierre con decisión
  explícita, separación entre persistencia e historial, reconciliación de PATCH incierto y control
  de concurrencia por versión.
- P03-B: formulario en secciones, edad derivada de solo lectura, matriz de laboratorio, cero vs
  ausente, fecha máxima local, focos excluyentes con ausencia distinta de «Ninguno», historial
  plegable y estados de categoría registrada y puntaje pendiente durante edición. El cálculo
  clínico TI-RADS no se modifica sin aprobación del protocolo; se documenta como BLOCKED clínico.
- P03-C/D: tarjetas de ecografía con miniatura contain, estados diferenciados, una acción principal
  y entrada segura al workspace sin iniciar trabajos automáticamente; selector de resultados legible;
  consentimiento con finalidad y versión explícitas, confirmación de evidencia y revocación con
  consecuencias reales; cronología con ID estable del backend sin deduplicar por texto; documentos
  sin accesos ficticios.
- Pruebas focalizadas, fixtures sintéticos coherentes y negativos separados, evidencias reales con
  Vite/MSW/Playwright y matriz P03 con estados honestos.

## Capabilities

### New Capabilities

- `expediente-clinico-operativo`: navegación, ficha, ecografías, resultados, consentimientos,
  cronología y exportación del caso clínico.

### Modified Capabilities

- `inferencia-interfaz`: el expediente reutiliza el flujo aprobado de análisis sin duplicar la
  lógica de trabajos ni iniciar análisis al navegar.
- `decisiones-medicas`: se conservan original, conclusión e inmutabilidad P02.3.

## Impact

Frontend médico (`pages/medico/`), API de pacientes, fichas, cronología y consentimientos, una
migración aditiva para idempotencia de casos y control de versión de ficha, contrato OpenAPI,
fixtures MSW, pruebas backend/frontend y E2E. No se alteran predicciones, pesos, imágenes
originales, conclusiones ni criterios clínicos. No se despliega producción.
