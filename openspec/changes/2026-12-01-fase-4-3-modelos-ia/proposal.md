# Proposal

## Why

La Fase 4.3 del plan externo de rediseño completa la administración de correo y la de modelos de IA. La pestaña Plantilla ya tenía su rediseño en el change `2026-12-01-fase-4-2-plantillas-correo`, pero la guardia compartida no estaba conectada a los dos hooks, la vista previa podía aceptar una respuesta vieja al pasar a un borrador inválido y guardar descartaba sin avisar los cambios del modo inactivo. Modelos de IA conservaba una pantalla monolítica, sin panel independiente del modelo activo, sin progreso por fragmentos ni reconciliación ante resultados inciertos.

## What Changes

- Conectar `useGuardiaCorreo` a `useServidorCorreo` y `usePlantillaCorreo` mediante una única instancia estable y aplicarla en manejadores y botones.
- Invalidar las peticiones de vista previa en curso al pasar a un borrador inválido.
- Advertir antes de guardar cuando el modo inactivo tiene cambios que el payload no enviará.
- Separar en Modelos de IA el panel del modelo activo, la tabla de versiones dentro de `DataPanel` y los diálogos de subida y activación.
- Subir paquetes ZIP con `FileDropzone`, progreso por fragmentos confirmados y un estado propio de procesamiento posterior al 100 %.
- Confirmar la activación comparando el modelo actual con el seleccionado, sin actualización optimista y con reconciliación del listado ante resultados inciertos.
- Mantener la dirección «Clinical Precision»: tokens existentes, superficies con borde y radio de 8 px, controles de 36 px, filas de 56 px y sin sombras decorativas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `correo-saliente`: guardia única entre servidor y plantilla, vista previa invalidada por borrador inválido y aviso de cambios en el modo inactivo.
- `modelos-ia`: administración visual de versiones, subida por fragmentos con reconciliación y activación confirmada.

## Impact

Solo `frontend/src/pages/admin/` (Correo y Modelos de IA), el `FileDropzone` del sistema de diseño, las historias y las pruebas de ambas pantallas. No cambia el contrato de API, el backend, el esquema, las dependencias ni el despliegue.
