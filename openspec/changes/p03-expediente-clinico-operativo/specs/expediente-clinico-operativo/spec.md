# expediente-clinico-operativo Delta

## ADDED Requirements

### Requirement: Acción Nuevo caso contextual

El detalle de un paciente activo con permiso SHALL ofrecer «Nuevo caso» como acción principal,
incluso con casos existentes. Un paciente archivado o sin permiso NO SHALL ofrecer creación. La
confirmación SHALL identificar al paciente por código y nombre autorizado si se consultó. El envío
SHALL bloquear doble click y navegar exactamente al ID devuelto con la pestaña Ficha. Un fallo de
recarga posterior NO SHALL declarar fallo de creación.

#### Scenario: Segundo caso

- **WHEN** el médico confirma «Nuevo caso» en un paciente activo con casos previos
- **THEN** se crea un único caso y la aplicación navega al ID exacto devuelto con la pestaña Ficha

#### Scenario: Paciente archivado o sin permiso

- **WHEN** el detalle corresponde a un paciente archivado o el rol no tiene permiso de escritura
- **THEN** no se ofrece la acción «Nuevo caso»

### Requirement: Idempotencia y reconciliación de creación

La creación SHALL ser idempotente por clave ante reintentos y carreras. Ante una respuesta incierta
se SHALL reconciliar consultando el detalle del paciente antes de permitir otro POST.

#### Scenario: Reintento con la misma clave

- **WHEN** se repite el POST con la misma clave de idempotencia
- **THEN** el servidor devuelve el mismo caso sin crear otro ni duplicar auditoría de alta

#### Scenario: Respuesta incierta

- **WHEN** la respuesta del POST se pierde antes de conocerse el resultado
- **THEN** la UI consulta el detalle del paciente y reutiliza el caso reconciliado antes de reintentar

### Requirement: Estructura y contexto del expediente

El encabezado SHALL consolidar paciente, caso y fecha de creación una sola vez, con título «Caso
clínico» o código, nunca «Caso CASO-…». Las pestañas existentes (`tab`, `inferencia`) SHALL
conservarse y seleccionar el recurso exacto. Los contadores SHALL tener semántica y destino real o
retirarse.

#### Scenario: Ruta profunda de resultados

- **WHEN** se abre `/medico/casos/:id?tab=resultados&inferencia=:inferenciaId`
- **THEN** la pestaña Resultados muestra exactamente la inferencia solicitada
- **AND** el encabezado no repite el código de caso ni la fecha

### Requirement: Exportación separada del paciente

La exportación JSON/CSV del paciente SHALL estar en un diálogo secundario con alcance, formato y
confirmación, separada del informe PDF del resultado. La operación SHALL conservar autorización y
auditoría existentes.

#### Scenario: Confirmar exportación del paciente

- **WHEN** el médico abre «Exportar datos del paciente» y elige formato y confirma
- **THEN** se solicita la exportación autorizada del paciente y no se confunde con el informe del caso

### Requirement: Guardia de cambios de la ficha

La ficha SHALL mantener borrador y baseline por ID de caso en un contexto. Antes de cambiar de
pestaña, cambiar de caso, salir de la SPA o volver con el navegador, con cambios pendientes, SHALL
ofrecer «Seguir editando», «Descartar cambios» y, si válido, «Guardar y continuar». Recarga o cierre
SHALL advertir con `beforeunload`. Cerrar la ficha con cambios pendientes SHALL exigir decisión
explícita. No se SHALL persistir PII en almacenamiento.

#### Scenario: Cancelar cambio de pestaña

- **WHEN** el médico edita TSH y elige la pestaña Ecografías, luego «Seguir editando»
- **THEN** la ficha permanece visible con el borrador intacto

#### Scenario: Guardar y continuar

- **WHEN** el médico elige «Guardar y continuar» y el PATCH se confirma
- **THEN** el baseline se actualiza y la navegación se completa
- **AND** si el PATCH falla, el borrador y los errores se conservan sin navegar

### Requirement: Persistencia separada del historial y concurrencia

Si el PATCH devuelve 2xx y la lectura del historial falla, SHALL mostrarse «Cambios guardados. No
pudimos actualizar el historial.» con reintento exclusivo del GET, sin repetir el PATCH ni borrar el
borrador. Un PATCH incierto SHALL reconciliarse consultando el estado antes de afirmar resultado. Un
conflicto de versión concurrente SHALL responder 409 y no sobrescribir cambios silenciosamente.

#### Scenario: Historial caído tras guardar

- **WHEN** el PATCH responde 200 y el GET del historial responde 500
- **THEN** la UI confirma que los cambios se guardaron y ofrece reintentar solo el historial

#### Scenario: Edición concurrente

- **WHEN** dos sesiones editan la misma ficha y la segunda guarda con una versión obsoleta
- **THEN** el servidor responde 409 `version_conflict` y la UI conserva el borrador para reconciliar

### Requirement: Encabezado y guardado de ficha

La ficha SHALL mostrar un único encabezado «Ficha clínica» con estado «Sin registrar / Abierta /
Cerrada / Estado no disponible». «Guardar cambios» SHALL ser la acción primaria y estar deshabilitada
si no hay cambios, la ficha está cerrada o el envío está pendiente. Cerrar o reabrir SHALL ser una
acción secundaria contextual y guardar no SHALL cerrar la ficha.

#### Scenario: Guardar sin cambios

- **WHEN** la ficha está abierta y no hay cambios en el formulario
- **THEN** «Guardar cambios» está deshabilitado y no se envía PATCH

### Requirement: Edad y matriz de laboratorio

La edad SHALL ser texto de solo lectura «Edad al registrar el caso». El laboratorio SHALL
organizarse en filas TSH/T3/T4 y columnas Valor, Unidad y Fecha, conservar precisión, distinguir 0
de ausente y usar fecha máxima local.

#### Scenario: Cero frente a ausente

- **WHEN** un valor de laboratorio es 0 y otro está vacío
- **THEN** se muestra 0 en el primero y ausencia en el segundo sin convertirlos

#### Scenario: Fecha máxima local

- **WHEN** se abre el selector de fecha de toma
- **THEN** la fecha máxima corresponde al día local de la institución

### Requirement: Focos ecogénicos excluyentes

«Ninguno» en focos SHALL ser excluyente y distinto de la ausencia de registro. Los mensajes de
validación SHALL aparecer junto al campo y en un resumen enfocable. El historial SHALL ser plegable
con número de versiones y detalle real.

#### Scenario: Focos excluyentes

- **WHEN** el usuario marca «Ninguno»
- **THEN** los demás focos se desmarcan; quitar todos no equivale a «Ninguno»

#### Scenario: Error de validación

- **WHEN** el usuario introduce una combinación clínica inválida
- **THEN** el mensaje aparece junto al campo y en el resumen enfocable sin guardar

### Requirement: Puntaje TI-RADS y discrepancia clínica

Mientras las características ecográficas estén editadas sin guardar, la UI NO SHALL mostrar el
puntaje guardado como vigente; SHALL indicar «Pendiente de recalcular al guardar». La categoría
registrada SHALL distinguirse del puntaje calculado. La corrección del cálculo de focos múltiples y
la puntuación de macrocalcificaciones quedan bloqueadas hasta aprobación del responsable clínico.

#### Scenario: Modificar características

- **WHEN** el médico cambia forma o focos
- **THEN** el puntaje anterior deja de mostrarse como actual y aparece «Pendiente de recalcular al guardar»

#### Scenario: Focos múltiples ACR

- **WHEN** se revisa la regla de focos múltiples y macrocalcificaciones frente al protocolo aprobado
- **THEN** la evidencia queda registrada como BLOCKED clínico, sin modificar el cálculo histórico

### Requirement: Presentación y estado de ecografías

Cada ecografía SHALL mostrar título con ordinal y fecha/hora, miniatura contain sobre fondo uniforme
y estado visible («Sin analizar», «En curso», «Resultado disponible», «Pendiente de revisión», «No
disponible»). Un error de consulta NO SHALL mostrarse como «Sin analizar». Los bloqueos SHALL mostrar
motivo verificable y enlace a consentimientos cuando corresponda.

#### Scenario: Consulta de resultados fallida

- **WHEN** falla la carga de resultados de una ecografía
- **THEN** la tarjeta muestra estado de error con reintento y no «Sin analizar»

### Requirement: Entrada segura al análisis

Cada ecografía SHALL tener una acción principal contextual sin duplicados. Navegar a una imagen
SHALL seleccionar exactamente esa imagen sin iniciar un trabajo. Un nuevo análisis SHALL usar la
confirmación aprobada y conservar el historial. El selector de resultados SHALL etiquetar por fecha,
hora, versión y número de ecografía, sin UUID ni `img-N`.

#### Scenario: Abrir análisis sin iniciar trabajo

- **WHEN** el médico pulsa «Abrir análisis» en una ecografía sin resultado
- **THEN** navega al workspace con esa imagen seleccionada y no crea un trabajo

#### Scenario: Imagen solicitada ausente

- **WHEN** el workspace recibe un identificador de imagen que no pertenece al caso
- **THEN** muestra un aviso y no sustituye silenciosamente por otra ecografía

### Requirement: Registro explícito de consentimiento

El registro SHALL exigir confirmación explícita de la finalidad aplicable y de la versión real del
documento firmado, sin suponer versión ni autorización por defecto y sin presentarse como captura
electrónica legal. El estado habilitante SHALL distinguirse del listado; cargando o error no equivalen
a ausencia; «Atención de salud: habilitada para análisis» solo con regla real cumplida y consulta
verificada.

#### Scenario: Registro sin versión por defecto

- **WHEN** se abre el diálogo de registro
- **THEN** la versión está vacía con ayuda «Introduce la versión que figura en el documento firmado»
- **AND** no se envía hasta confirmar finalidad, versión y evidencia

#### Scenario: Consulta de consentimientos fallida

- **WHEN** la consulta de consentimientos falla
- **THEN** el estado habilitante no afirma ausencia ni habilitación

### Requirement: Revocación y separación de refresco

La revocación SHALL mostrar finalidad, versión, fecha y consecuencias reales sobre nuevos trabajos y
trabajos en curso. Éxito de mutación y refresco posterior SHALL separarse con reintento seguro.

#### Scenario: Revocación de único consentimiento

- **WHEN** el médico revoca el único consentimiento vigente
- **THEN** se advierte que los nuevos análisis quedarán bloqueados y se conserva el historial

#### Scenario: Refresco posterior fallido

- **WHEN** la mutación responde con éxito y el refresco de la lista falla
- **THEN** se muestra el éxito de la mutación y se ofrece reintentar el refresco sin repetirla

### Requirement: Cronología sin deduplicación por texto

El backend SHALL exponer un identificador estable por evento. El frontend SHALL eliminar solo
duplicados con el mismo ID; sin ID SHALL conservar todas las filas con clave local determinista. El
orden descendente SHALL ser estable por instante y desempate, en zona institucional, sin repetir la
fecha completa en cada línea. Los enlaces a recursos solo SHALL mostrarse si la ruta existe y está
autorizada.

#### Scenario: Eventos distintos con igual texto y fecha

- **WHEN** la cronología contiene dos eventos con mismo título, fecha y actor pero IDs distintos
- **THEN** ambos se muestran en orden descendente estable

#### Scenario: Fecha inválida

- **WHEN** un evento tiene una fecha no parseable
- **THEN** se conserva en la lista con una indicación de fecha no disponible sin romper la vista

### Requirement: Documentos sin accesos ficticios

El contador de documentos NO SHALL presentarse como herramienta si no existe API/listado autorizado.
La exportación del paciente SHALL conservar autorización y auditoría y mostrar alcance y PII antes de
descargar. No se simulan archivos ni descargas reales en evidencias.

#### Scenario: Sin API de documentos

- **WHEN** el caso muestra un conteo de documentos sin ruta de consulta disponible
- **THEN** el contador operativo se retira y el alcance pendiente queda documentado
