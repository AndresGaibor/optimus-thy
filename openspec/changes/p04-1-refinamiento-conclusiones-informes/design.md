# Design: p04-1-refinamiento-conclusiones-informes

## Formateadores PDF

`inferencia.py` define `_etiqueta_ia` para salidas de IA y `_etiqueta_clinica` para
clasificaciones registradas por el profesional. El bloque de conclusión usa el primero para el
resultado original y el segundo para `resultado_corregido`; no se toca el valor persistido.
`_formatear_mapa`, `_numero`, `_caja_texto` y `_rol_texto` convierten umbrales, coordenadas,
regiones y roles en texto legible; los roles conocidos muestran su nombre traducido y conservan el
código original entre paréntesis para auditoría.

## Orden y paginación

El informe individual ubica identificación, resultado de IA, conclusión y luego imagen, nódulos y
detalles técnicos. Los bloques de encabezado con su tabla o imagen se agrupan con `KeepTogether`;
los estilos `seccion` y `subseccion` usan `keepWithNext`. Las imágenes se escalan proporcionalmente
al área útil sin recortes ni regeneración. El consolidado reutiliza los mismos formateadores y
mantiene su nota explícita sobre identificador de contenido, huella de archivo y ausencia de firma
digital.

## Diálogo de conclusión

`ConclusionVista` compone la identificación clínica común y concentra puntuación global, fecha y
modelo en el panel expandible de detalles técnicos. `FormularioConclusion` conserva validación,
borrador y tamaño de controles; elimina callouts y metadatos repetidos. El aviso de conservación de
la predicción queda una sola vez en la descripción del formulario. Los avisos de guardado no se
muestran para conclusiones ajenas.

## Reconciliación autenticada

`manejarErrorEnvio` recibe `autorIdEsperado` (prop `usuarioId` o sesión activa) y
`coincideBorrador` exige que `decision.autor.id` coincida antes de confirmar el registro como
propio. Si la identidad falta o difiere, la conclusión se presenta como conflicto ajeno, sin
atribuirla ni reenviar automáticamente. `ConclusionSeleccionada` solo muestra el aviso de guardado
cuando el autor registrado coincide con la sesión.

## Fixtures sintéticos

Los fixtures de UI se validan con reglas equivalentes a `_resultado` de
`backend/app/jobs/manejadores.py`: límite de tres nódulos, índices únicos en rango, clases y
probabilidades admitidas, caja numérica dentro de la imagen y puntuación global coherente. Los
escenarios de estrés o históricos se documentan explícitamente. El generador de PDFs sintéticos
repite las validaciones y comprueba que la fecha de generación sea posterior a toda conclusión
incluida.
