# Tasks

- [x] Extraer `useListadoPacientes` con debounce de 300 ms, paginación de 20, invalidación de respuestas fuera de orden y recarga sin consultas redundantes.
- [x] Crear `PacientesFiltros` y `PacientesTabla`; integrar búsqueda, filtro, tabla y `Pagination` en un `DataPanel`.
- [x] Extraer `DialogoAltaPaciente`; conservar los cuatro campos, validaciones, confirmación de duplicado y limpieza de datos.
- [x] Proteger el alta con guardia síncrona, cierre bloqueado durante el envío y manejo de excepciones de red.
- [x] Refinar `DialogoDetallePaciente` con `side="right"`, detalle real, estados y foco restaurado.
- [x] Sustituir la tabla anidada de casos por una lista compacta con separadores y enlace al caso.
- [x] Refinar `DialogoArchivadoPaciente` y `useArchivadoPaciente` con código, bloqueo y criterio `archivado_en != null`.
- [x] Ajustar la ilustración, la marca del panel y el icono del segundo factor.
- [x] Actualizar y ampliar las pruebas de pacientes; pasar typecheck, ui:check, tamanos, lint y formato.
- [ ] Aprobación visual del diseñador externo.
