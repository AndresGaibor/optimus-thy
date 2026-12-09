# Design

## Contexto

El repo operativo ya tiene una ficha versionada con `PATCH`, snapshot por versión, cierre y reapertura, y una pestaña «Ficha» que solo muestra estado e historial. Se amplía con las variables del protocolo sin cambiar esa mecánica.

## Decisiones

### La lectura de valores viaja en `GET /casos/{caso_id}/ficha`

Se añade `ficha: FichaOut | None` a `FichaEstadoOut`. Mantiene el endpoint y los campos actuales (`registrada`, `cerrada_en`, `cerrada_por_id`, `cerrada_por_nombre`), así que la interfaz existente sigue funcionando y la nueva obtiene los valores en la misma llamada. Alternativa descartada: un `GET /casos/{id}/ficha/valores` separado, que obligaría a dos peticiones y a un estado de carga duplicado.

### La edad y el puntaje son derivados y no editables

`FichaCambio` usa `extra="forbid"`, de modo que enviar `edad_anios` o `tirads_puntaje` responde 422 sin lógica adicional. `CAMPOS_DE_FICHA` (snapshot) = campos editables + `edad_anios` + `tirads_puntaje`; `CAMPOS_EDITABLES` no los incluye.

La edad se calcula como años cumplidos entre `identidad.fecha_nacimiento_cifrada` (texto ISO ya descifrado por `EncryptedBytes`) y `caso.creado_en.date()`. Si falta la identidad, la fecha no es válida o el resultado sale de 0–120, queda nula.

El puntaje suma composición + ecogenicidad + forma + márgenes y usa el máximo de `PUNTOS_FOCOS`; si falta una de las cinco, queda nulo. La categoría TR1–TR5 la asigna el especialista.

### Validación de categorías y focos con mensaje por campo

Constantes explícitas en `api/fichas.py` y helpers `_opcion_admitida` y `_focos_admitidos`; los errores se acumulan y se devuelven juntos en un 422 con `{"error":{"code":"validation_error","message":...}}`. La normalización pasa a minúsculas, quita acentos y sustituye espacios y guiones por `_`; el sexo acepta además `f` y `m`.

### Estado de malignidad con referencia suficiente

`_validar_malignidad` calcula soporte benigno (Bethesda II o histopatología benigna) y maligno (Bethesda V/VI o histopatología maligna). Si ambos existen, rechaza por contradicción aunque no se envíe estado. «No concluyente» no habilita nada. Sin estado no se exige referencia, pero la contradicción sigue siendo error.

### El snapshot conserva la lectura legible

`_texto` serializa listas y booleanos a texto legible («puntiformes, macrocalcificaciones», «Sí»/«No»), porque `VersionFichaOut` y la interfaz de historial ya trabajan con `dict[str, str | None]`. Los datos autoritativos son las columnas, no el snapshot.

### La interfaz reutiliza el panel existente

`FichaCasoPanel` ya orquesta estado, cierre, reapertura e historial. Se le añade el formulario (`FormularioFicha`) y un `guardar` en `useEstadoFicha`; el formulario se deshabilita con `cerrada_en` no nulo y reutiliza los componentes del sistema de diseño. La edad y el puntaje se muestran en `Input` de solo lectura.

## Riesgos

- Migración en producción: solo añade columnas nullable y dos `CHECK`; el `downgrade` elimina los checks y las columnas. No rellena filas: la edad se calcula al leer o al siguiente guardado.
- Cambiar `FichaEstadoOut` es aditivo; los consumidores actuales ignoran el campo nuevo.
- El estado de malignidad depende de datos diagnósticos referenciados; si el especialista corrige Bethesda o histopatología sin corregir el estado, el guardado se rechaza y debe ajustar ambos.
