# Proposal

## Why

La pestaña Plantilla del correo quedó fuera del rediseño de la Fase 4: el editor y la vista previa comparten una rejilla de dos columnas iguales, las acciones de guardado viven en un pie lejano, la inserción de variables pierde la selección al pulsar el botón y la vista previa no distingue entre «actualizando», «desactualizada» y «error». Además, la validación del contrato (asunto, cinco campos, HTML y variables) no se aplica antes de guardar, no existe «Descartar» y el botón de prueba puede lanzarse con borradores sin guardar.

La Fase 4.1 dejó tres huecos en SMTP: un puerto vacío no cuenta como cambio, no existe exclusión mutua entre guardar, probar y restaurar, y un fallo al leer la plantilla rompe también el servidor porque la carga es única.

## What Changes

- Reorganizar la pestaña Plantilla en barra de acciones, panel de edición (44 %) y vista previa (56 %), apilados por debajo de `xl`.
- Mantener Diseño y HTML como borradores separados con un control segmentado compacto y asunto compartido; sin conversiones ficticias.
- Corregir la inserción de variables para conservar selección y foco, reemplazar la selección y funcionar con ratón y teclado.
- Añadir un editor HTML sin dependencias, con barra de variables, contador y aviso de enlace ausente.
- Validar asunto, cinco campos, HTML y variables antes de guardar, mostrando errores solo tras interactuar.
- Distinguir los estados de la vista previa, conservar la última válida y permitir reintentar sin aceptar respuestas fuera de orden.
- Guardar, descartar y restaurar con bloqueo de duplicados; diálogo de restauración que no se cierra hasta recibir respuesta correcta.
- Bloquear «Enviar prueba» con la causa visible y compartir el bloqueo con SMTP.
- Corregir puerto vacío, exclusión de operaciones, carga independiente y estado de la prueba en SMTP.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `correo-saliente`: editor de plantillas, vista previa y estado de la prueba con las garantías descritas.

## Impact

Solo `frontend/src/pages/admin/` (componentes y hooks de Correo), las historias y las pruebas de correo. No cambia contrato de API, backend, esquema, dependencias ni otros módulos.
