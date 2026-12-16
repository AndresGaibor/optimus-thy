# Design: p03-1-expediente-clinico-refinamiento

## Contexto

Base `3ae38d1d26` en `main`. P03 aprobado se conserva; P02.1–P02.3 no se rediseñan. Todo dato de
prueba es sintético. La identidad solo se libera mediante el diálogo autorizado existente y la
autorización permanece en servidor.

## Decisiones

### Encabezado e identidad

`CasoEncabezado` concentra en una sola superficie en tarjeta el contexto clínico (paciente, caso,
fecha de creación), el título «Caso clínico», el acceso autorizado «Ver identidad» como botón
secundario visible con icono y las acciones. `CasoResumen` pasa a una banda compacta integrada en
el mismo encabezado; sus enlaces reales a ecografías/análisis se conservan. El botón de identidad
solo se muestra con `paciente.leer` y conserva el diálogo de verificación y registro de identidad
ya aprobado. La exportación del paciente se traslada a `ActionsMenu` («Acciones del caso») como
acción secundaria, manteniendo el ítem deshabilitado con explicación cuando falta permiso, el
diálogo de alcance/formato y la auditoría existentes.

### Ficha plegable, navegación y validación

`Disclosure` gana props opcionales controladas (`open`, `onOpenChange`, `id`) manteniendo
`defaultOpen` y su uso nativo `details/summary`. `FormularioFicha` monta cuatro `Disclosure`
independientes: Antecedentes, Laboratorio, Características ecográficas y Citología y diagnóstico.
Los valores viven en `FichaContext`, por lo que plegar/desplegar no pierde borrador ni dispara
PATCH/GET. La barra de guardado permanece `sticky` con el indicador de cambios pendientes.

La navegación entre secciones usa botones que abren la sección destino y desplazan el foco, sin
cambiar URL ni almacenamiento. Los campos tienen `id` estable `ficha-<campo>`. Ante errores de
validación locales, se abre la sección del primer error y se enfoca el campo si el foco no está ya
en él; ante un error de servidor `validation_error` reconocible por etiqueta (`estado de
malignidad`, `composición`, `ecogenicidad`, `forma`, `márgenes`, `focos`, `Bethesda`, etc.) se hace
lo mismo. El resumen de errores sigue siendo enfocable y conserva su semántica.

### Acceso a la conclusión médica

`ResultadosDelCaso` ofrece un enlace visible «Ir a conclusión médica» cuando hay inferencia
seleccionada, dirigido a `#conclusion-medica`. No se duplica ni reimplementa el panel de conclusión
P02.3; `ConclusionSeleccionada` conserva sus decisiones, contexto clínico, permisos e inmutabilidad.

### Guardia de borrador y reconciliación

`GuardiaFicha` intercepta enlaces y `popstate`. Con el `idx` que React Router guarda en
`history.state`, ante atrás/adelante con borrador se restaura la entrada actual con
`history.go(-delta)` sin truncar el historial hacia adelante; el diálogo guarda el destino pendiente
y solo navega tras elegir descartar/guardar. Cancelaciones reiteradas no apilan destinos ni
duplican entradas; si no hay `idx` se conserva una restauración segura sin permitir dobles
diálogos. `beforeunload` mantiene la advertencia de recarga/cierre.

`cambiosConfirmados` compara semánticamente: decimales por valor numérico normalizado, `null`/vacío
equivalentes para campos vaciados, listas de focos sin depender de orden y booleanos por igualdad.
Si un PATCH incierto (red/5xx) se reconcilia con una lectura donde el cambio no está aplicado, se
actualiza el baseline al estado observado conservando el borrador (`conflicto`) para revisar antes
de reintentar; si la lectura falla, el borrador y el mensaje incierto se conservan. Un 409
concurrente ya actualiza baseline y versión sin sobrescribir.

### Consentimiento incierto entre aperturas

La incertidumbre de un alta con respuesta perdida se conserva en `ConsentimientosCaso` mientras el
diálogo se cierra y reabre. Al reabrir se muestran la finalidad y versión pendientes en estado
incierto, sin permitir un segundo POST ciego; «Actualizar estado» refresca la lista y, si aparece el
consentimiento nuevo coincidente, se confirma como registrado. Solo tras una actualización exitosa
puede habilitarse un reintento explícito. La revocación conserva su tratamiento incierto existente.

### Cierre y reapertura concurrentes

`POST /ficha/cerrar` y `/ficha/reabrir` aceptan `version_esperada` opcional como query param. Si se
envía y no coincide con la versión actual bajo bloqueo del caso, responden 409 `version_conflict`
sin modificar `cerrada_en`. El token `version_actual` combina las versiones clínicas de
`FichaVersion` con `FichaClinica.transiciones_version` (migración `0033`), que avanza en cada
cierre o reapertura efectiva; así una sesión con el token de una ficha abierta no puede cerrarla
después de que otra sesión la cerrara y reabriera. El frontend envía la versión conocida, y ante
conflicto recarga el estado, actualiza baseline, conserva el borrador y no declara
cierre/reapertura. El botón de acción no se ofrece mientras el estado carga o es inválido y el
cierre con borrador exige decisión explícita.

### TI-RADS: bloqueo, protección y propuesta versionada

Se mantiene el algoritmo vigente sin cambios y el bloqueo clínico P03-B19. Protecciones añadidas:
- Un PATCH de campos no TI-RADS no recalcula `tirads_puntaje` de una ficha existente; solo una ficha
  nueva o un cambio en las cinco características dispara el cálculo vigente.
- La UI identifica el puntaje como regla vigente pendiente de validación clínica y no lo presenta
  como resultado del protocolo aprobado; la categoría registrada permanece independiente.
- Se documenta la propuesta `acr-2017-protocolo-v2` en `backend/app/tirads_propuesta.py` como
  función pura no conectada a la API: macrocalcificaciones = 1, periféricas = 2, puntiformes = 3,
  suma de focos aplicables; `ninguno` sigue siendo excluyente y lista vacía/nula deja puntaje nulo.
  Las pruebas cubren todas las combinaciones de focalidad y el producto de columnas, incluidas las
  fronteras de categoría y el máximo 17 (requiere futura migración del CHECK, hoy 0–14).
- La activación de v2 requiere aprobación explícita del responsable clínico, migración versionada y
  no recalcula `FichaClinica` ni `FichaVersion` históricas.

## Verificación

Pruebas focalizadas frontend/backend, regresiones P02/P03, `bun run test`, backend aislado, lint,
typecheck, build, ui:check/tamanos, OpenSpec strict, E2E Playwright con capturas únicas en claro y
oscuro para 1366×768, 1440×900 y 1920×1080, revisión independiente y ZIP verificado por SSH.

## Riesgos

- El query param de cierre es opcional: clientes antiguos mantienen comportamiento actual; los
  nuevos obtienen protección concurrente.
- La propuesta TI-RADS no se activa; el bloqueo clínico sigue siendo el estado honesto de P03-B19.
- La restauración de historial depende de `history.state.idx` de React Router; sin él se aplica
  restauración de respaldo sin doble diálogo.
