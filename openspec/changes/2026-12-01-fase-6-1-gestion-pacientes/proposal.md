# Proposal

## Why

La gestión de pacientes conserva una pantalla funcional pero con deuda de composición: filtros y tabla separados, estados de carga y error mezclados, un inspector reconstruido desde la fila y un alta sin protección completa frente a duplicados o cierres durante el envío. La Fase 6.1 la alinea con Clinical Precision sin cambiar contratos ni agregar funcionalidades.

## What Changes

- Agrupar búsqueda, filtro, tabla y paginación en un único `DataPanel`, con debounce de 300 ms, invalidación de respuestas fuera de orden y paginación real de 20.
- Distinguir carga, error, vacío y sin resultados; conservar filtros durante los reintentos.
- Extraer el alta a un diálogo con identificación mínima, validación local de fecha y documento, guardia síncrona y confirmación explícita de duplicados.
- Convertir el detalle en un inspector lateral con el `PacienteDetalle` real y una lista compacta de casos.
- Refinar el archivado con código interno, bloqueo durante la petición y criterio consistente de `archivado_en`.
- Ajustar la ilustración y la marca del panel editorial de acceso y mover el icono de seguridad antes del título.
- Mantener la privacidad: el listado solo muestra códigos internos.

## Capabilities

### Modified Capabilities

- `pacientes`: nueva composición del listado, alta, inspector, casos y confirmación de archivado.

## Impact

Solo frontend: páginas y hooks de pacientes, pruebas, `AuthLayout`/`LoginChallengeForm`, baseline de tamaño reducido y este change. No cambia backend, OpenAPI, dependencias ni otros módulos.
