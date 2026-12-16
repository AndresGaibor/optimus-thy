# Design: p03-expediente-clinico-operativo

## Contexto y restricciones

Base `1e12926` en `main`. P02.1–P02.3 están integrados y no se rediseñan. Todo dato de prueba es
sintético. La autorización se mantiene en servidor; la identidad solo se revela por el diálogo
autorizado existente. El repositorio usa React Router con `BrowserRouter`, por lo que la guardia de
borrador no puede depender de `useBlocker` de data router.

## Decisiones

### Idempotencia de creación de caso

`POST /pacientes/{id}/casos` acepta un cuerpo opcional `{clave_idempotencia}` (string seguro de
8–64 caracteres `[A-Za-z0-9._:-]`). Se añade `casos.clave_idempotencia` nullable con restricción única
`(paciente_id, clave_idempotencia)` mediante migración aditiva. Ante reintento con la misma clave
se devuelve el caso existente con su ID exacto y no se crea otro ni se duplica auditoría de alta.
Sin clave se conserva el comportamiento actual. La comprobación se hace bajo bloqueo del paciente;
una colisión de integridad concurrente se reconcilia consultando el caso existente. El frontend
genera una clave por intento lógico, bloquea doble envío y, si la respuesta es incierta, consulta
el detalle del paciente para reconciliar antes de permitir otro POST.

### Guardia de ficha y versión

El borrador y el baseline viven en un contexto de ficha montado por `CasoPage`, con identidad por
`casoId`. La ficha registra su estado sucio/guardar/descartar en ese contexto. `CasoPage` consulta
el guardia antes de cambiar de pestaña y ofrece un diálogo con «Seguir editando», «Descartar
cambios» y «Guardar y continuar». La salida de SPA se intercepta con listener de captura sobre
enlaces y `popstate`; recarga/cierre usa `beforeunload`. Nada se persiste en almacenamiento.

La ficha envía `version_esperada` opcional en PATCH. El backend, dentro del bloqueo de la ficha,
rechaza con 409 `version_conflict` si la versión actual difiere; la respuesta incluye el estado
actual para reconciliación sin sobrescritura silenciosa. El frontend separa la confirmación del
PATCH de la recarga del historial: si el PATCH fue 2xx y el GET falla, conserva el estado guardado,
indica «Cambios guardados. No pudimos actualizar el historial.» y reintenta solo el GET. Si el PATCH
es incierto (red/5xx), consulta el estado y compara versión para reconciliar antes de afirmar éxito
o fracaso.

### TI-RADS

No se modifica `_puntaje_tirads` ni se recalculan fichas históricas. En UI, al modificar cualquiera
de las cinco características, el puntaje guardado deja de mostrarse como vigente y aparece
«Pendiente de recalcular al guardar», junto a la distinción «Categoría registrada» y «Puntaje
calculado».

**Discrepancia contrastada con el protocolo aprobado (`docs/referencia/02-proyecto-de-investigacion/Proyecto_Investigacion_OPTIMUS_THY_ESPOCH.md`, Figura 6, ACR White Paper 2017):**

1. El protocolo transcribe «ECHOGENIC FOCI, elegir todas las aplicables» con macrocalcificaciones
   = 1, calcificaciones periféricas/en anillo = 2 y focos puntiformes = 3, sumando los puntos de
   las cinco columnas. `backend/app/api/fichas.py` define `PUNTOS_FOCOS` con macrocalcificaciones
   = 2 y aplica `max()` entre los focos seleccionados (`_puntaje_tirads`), no la suma. Ejemplo:
   macrocalcificaciones + puntiformes da 3 en el servidor y 4 (1 + 3) según la transcripción del
   protocolo; macrocalcificaciones solas da 2 frente a 1.
2. La prueba existente `backend/tests/test_ficha_variables.py::test_los_focos_multiples_usan_el_mayor_puntaje`
   fija el comportamiento actual; los registros históricos y sus versiones no se recalculan.

Ambos puntos quedan **BLOCKED clínico** hasta que el responsable del protocolo confirme la regla
definitiva y autorice una migración de datos si corresponde. No se altera el cálculo, ni las
fichas históricas, ni los tests que documentan el comportamiento vigente. El fixture válido se
alinea con el cálculo actual del servidor y los escenarios inconsistentes se etiquetan como
inválidos intencionales.

### Cronología

El backend incluye `id` estable por evento (`tipo:uuid-recurso` o equivalente de versión) y un
`recurso` opcional con tipo/ID para enlace exacto cuando exista ruta autorizada. El frontend elimina
solo duplicados con el mismo `id`; sin `id`, conserva todas las filas con clave local determinista
(índice de desempate) y nunca deduplica por texto, fecha o actor.

### Consentimiento y ecografías

El formulario no preselecciona versión ni finalidad como autorización implícita: exige confirmar
finalidad aplicable (inicialmente atención de salud como opción visible) y versión real escrita por
el usuario. El copy distingue registro de evidencia de captura legal. El estado habilitante se
calcula con los consentimientos vigentes de atención de salud cuando la consulta fue verificada;
cargando/error no equivalen a ausencia.

Las tarjetas de ecografía usan una acción principal contextual y un enlace al workspace con
`?tab=ecografias&imagen=<id>` sin iniciar trabajos automáticamente. «Nuevo análisis» reutiliza la
confirmación aprobada. El workspace selecciona exactamente la imagen solicitada y no sustituye
recursos no disponibles.

## Verificación de integración

- El snapshot oscuro de la galería de ecografías conserva el fondo uniforme del lienzo mediante el
  token de superficie oscura; las miniaturas usan `contain` y no reciben filtros ni retoques.
- La aceptación automatizada E2E cubre los 62 criterios verificables en navegador (sin incluir el
  bloqueo clínico de TI-RADS): búsqueda y detalle de pacientes, creación idempotente, encabezado,
  ficha y guardia de borradores, persistencia/versión, consentimientos, cronología, exportación,
  capturas en 1366x768/1440x900/1920x1080 claro y oscuro, zoom equivalente 200 %, foco y axe.
- La consulta de decisión de una inferencia sin decisión registrada devuelve 404 por contrato; la
  UI lo muestra como estado «Pendiente» y la aceptación lo distingue de errores inesperados.
- Se añadieron pruebas de aislamiento del borrador entre casos (B07) y del enlace de resolución de
  un bloqueo por consentimiento (C07). La evidencia completa y la matriz se entregan en el ZIP.
- La revisión independiente del commit `3778bd6` señaló tres defectos de recuperación (diálogos de
  consentimiento/revocación atascados tras fallo incierto y clave idempotente nueva al reintentar
  el primer caso). Se corrigieron y cubrieron con regresiones en `e2ad70c`.
- El paquete local y su SHA-256 se generaron, pero la transferencia SSH a `macbook`
  (`100.69.241.51`) quedó **BLOCKED** en dos intentos porque el peer Tailscale está offline (última
  señal 28 m). El ZIP permanece disponible en `/tmp/p03-delivery/` para reenviar cuando el MacBook
  esté activo; no se declara transferencia verificada.

## Riesgos y mitigación

- Migración aditiva nullable: segura en producción; downgrade elimina solo columnas/índices nuevos.
- Guardia con router clásico: interceptar enlaces/popstate puede cubrir navegación SPA; beforeunload
  cubre recarga. Pruebas específicas de teclado y cancelación.
- Concurrencia: 409 explícito; nunca fusionar silenciosamente.
- Cambio clínico: bloqueado; no se toca el criterio ni se declara aprobado.
