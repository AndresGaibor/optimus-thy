# Tasks

- [x] Conectar una única `useGuardiaCorreo` a `useServidorCorreo` y `usePlantillaCorreo`, con referencia estable entre renders. Verificar con las pruebas de correo.
- [x] Aplicar la exclusión en los manejadores y en los botones de guardar SMTP, guardar plantilla, restaurar y probar; corregir la reserva del guardado SMTP cuando la validación falla.
- [x] Invalidar la petición de vista previa en curso también cuando el borrador pasa a inválido. Verificar con la prueba de vista previa inválida.
- [x] Avisar antes de guardar cuando existen cambios pendientes en el modo de edición inactivo, con diálogo de confirmación. Verificar con la prueba del aviso.
- [x] Eliminar imports sin utilizar y pasar `typecheck` sobre Correo.
- [x] Revisar la integración de Modelos de IA: panel del modelo activo, tabla con `DataPanel`, nombre y versión agrupados, hash abreviado con copia y `FileDropzone` para el ZIP.
- [x] Verificar el progreso por fragmentos confirmados y el estado independiente de procesamiento posterior al 100 %.
- [x] Verificar la confirmación de activación, la exclusión de operaciones, la protección contra envíos duplicados y la conservación de formularios ante errores.
- [x] Verificar la reconciliación con la API ante resultados inciertos y la ausencia de actualización optimista del modelo activo.
- [x] Añadir pruebas de reconciliación y de estado no optimista en Modelos de IA.
- [x] Pasar el gate técnico: pruebas específicas de correo-admin y modelos-ia, `typecheck`, `ui:check`, `tamanos`, lint y formato de los archivos tocados.
- [ ] Revisión visual y aprobación estética por el diseñador externo.
