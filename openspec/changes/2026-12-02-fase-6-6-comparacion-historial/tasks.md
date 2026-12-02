# Tasks

## Fundamentos compartidos

- [ ] 1. Unificar la correspondencia de resultados en `resultadosFormato.ts` y retirar las copias de `conclusion/compartidos.ts`, `comparacion/agrupacion.ts` e `historial/compartidos.ts`. Verificación: `bunx vitest run --project=app src/test/clinical-patterns.test.tsx`.
- [ ] 2. Añadir el máximo de probabilidades válidas como utilidad compartida, sin convertir inválidos en cero. Verificación: prueba nueva de `resultadosFormato` dentro del archivo de comparación.
- [ ] 3. Corregir `src/test/selector-inferencia.test.tsx:73` al nombre accesible «Seleccionar PAC-0003 (sin casos)». Verificación: `bunx vitest run --project=app src/test/selector-inferencia.test.tsx`.

## Comparación

- [ ] 4. Rehacer `ComparacionResultadosPage`: encabezado médico, aviso compacto, banda de cinco columnas, nota de alcance y espacio de dos columnas. Verificación: `bunx vitest run --project=app src/test/comparacion-resultados.test.tsx`.
- [ ] 5. Implementar `ComparacionResumen`, `ComparacionSelectorImagen`, `ComparacionDetalle` y `ComparacionMatriz`; eliminar la tabla completa por imagen. Verificación: misma prueba.
- [ ] 6. Ajustar la agrupación: clave imagen+caso, versiones por `modelo.id@version`, todas las ejecuciones, conflicto de casos visibles y orden con fechas protegidas. Verificación: misma prueba.
- [ ] 7. Añadir el veredicto `No verificable` y el texto correcto de `Sin comparación`, manteniendo el resumen consistente. Verificación: misma prueba.

## Historial

- [ ] 8. Rehacer `HistorialInferenciasPage` con `DataPanel`, descripciones por ámbito y «Volver al caso». Verificación: `bunx vitest run --project=app src/test/historial-inferencias-page.test.tsx`.
- [ ] 9. Reemplazar el filtro de paciente por `SelectorPacienteFiltro`, validar `desde <= hasta`, añadir «Limpiar filtros» y reiniciar desplazamiento. Verificación: misma prueba.
- [ ] 10. Ajustar la tabla: columnas, fecha en dos líneas, imagen mono con alternativa accesible, predicción compartida, modelo sin duplicar `v` y «Ver resultado» a la inferencia concreta. Verificación: misma prueba.
- [ ] 11. Refinar `useHistorial`: invalidación por generación, paginación local del caso sin recarga y estados sin falso vacío. Verificación: misma prueba.

## Resultados

- [ ] 12. Conservar el orden de la API en `ResultadosDelCaso` y no sustituir una inferencia inexistente. Verificación: `bunx vitest run --project=app src/test/caso-espacio.test.tsx`.
- [ ] 13. Refrescar solo el recurso correspondiente en `ResultadoArtefactos` e invalidar estados por identidad y tipo. Verificación: prueba de artefactos de la fase.
- [ ] 14. Persistir el estado incierto de `ConclusionMedica` por caso e inferencia y consultar antes de reabrir. Verificación: `bunx vitest run --project=app src/test/conclusion-medica.test.tsx`.
- [ ] 15. Compactar la pestaña Resultados: gaps, `SupportNotice` y altura del lienzo de 320 a 380 px en ventanas de 900 px, manteniendo `object-fit: contain`. Verificación: captura 04.

## Historias y evidencia

- [ ] 16. Crear historias CSF3 de Comparación e Historial con carga, vacío, error y contenido, etiquetadas `ai-generated`. Verificación: `bun run catalogo:test`.
- [ ] 17. Generar `01-comparacion-desktop.png` (1440×900), `02-comparacion-mobile.png` (390×844), `03-historial-desktop.png` (1440×900) y `04-resultados-refinados.png` (1440×900) con API simulada y datos sintéticos. Verificación: revisión de las cuatro imágenes.
- [ ] 18. Ejecutar `bunx vitest run --project=app` sobre las pruebas de la fase, `bun run typecheck`, `bun run ui:check`, `bun run tamanos`, lint y formato de los archivos modificados. Verificación: salida real registrada en `ENTREGA.md`.
- [ ] 19. Empaquetar `optimus-thy-fase6-6-entrega.zip` con archivos de esta iteración, dependencias locales, diff, `ENTREGA.md` y las cuatro capturas; verificar integridad y copiar al MacBook con ruta, tamaño y SHA-256. Verificación: comprobación del ZIP y `shasum -a 256`.

## OpenSpec

- [ ] 20. Registrar en este change que la Fase 6.5 se entregó sin change propio y validar con `openspec validate --strict`. No archivar ningún change ni marcar aprobación visual.
