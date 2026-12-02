# Tareas

- [x] Crear `plantillaCorreo.ts` con límites, validación, payload, detección de cambios, inserción de variables y `useVistaPlantilla` con debounce, estado y protección de respuestas fuera de orden. Verificar con las pruebas del editor.
- [x] Reescribir `usePlantillaCorreo.ts`: plantilla guardada y borrador separados, guardado y restauración con bloqueo de duplicados y `restaurar` que solo devuelve `true` con respuesta correcta.
- [x] Rehacer `CorreoCampoPlantilla.tsx`: acciones de variable junto a la etiqueta, selección recordada, reemplazo de selección, foco y cursor restaurados.
- [x] Crear `CorreoEditorHtml.tsx`: área monoespaciada de 320 px mínimo, barra de variables, contador y aviso de enlace ausente, sin dependencias.
- [x] Crear `CorreoPlantillaAcciones.tsx` con título, estado real, motivo del bloqueo y acciones Descartar, Enviar prueba y Guardar plantilla.
- [x] Rehacer `CorreoVistaPrevia.tsx`: superficie única, selector Escritorio/Móvil con iconos y estados vacía, actualizando, vigente, desactualizada y error con Reintentar.
- [x] Rehacer `CorreoPlantillaForm.tsx`: 44/56 desde `xl`, control segmentado compacto, asunto compartido, validación tras interacción y restauración secundaria al final.
- [x] Corregir SMTP: puerto como cambio pendiente, guardado bloqueado durante la prueba, bloqueo compartido, carga independiente y estado de la prueba con iconos.
- [x] Actualizar `useCorreo.ts` y `CorreoPage.tsx` para cargas y errores independientes, diálogo de restauración que espera la respuesta y prueba de la plantilla con causa visible.
- [x] Ampliar las pruebas de correo: selección, modos, longitudes, vista previa fallida y fuera de orden, descarte, bloqueos de prueba, duplicados, puerto vacío y carga independiente. Verificar con `bunx vitest run --project=app src/test/correo-admin.test.tsx`.
- [x] Actualizar las historias de `CorreoPage` y verificar con `bunx vitest run --project=storybook src/pages/admin/CorreoPage.stories.tsx`.
- [x] Pasar el gate técnico: `bun run typecheck`, `bun run lint`, `bun run ui:check`, `bun run tamanos` y `bunx prettier --check` sobre los archivos tocados.
- [ ] Revisión visual y aprobación estética por el diseñador externo con la captura de la aplicación integrada.
