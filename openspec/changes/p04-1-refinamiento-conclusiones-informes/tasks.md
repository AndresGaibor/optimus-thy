# Tasks: p04-1-refinamiento-conclusiones-informes

## A. Informes PDF

- [x] A1. Separar `_etiqueta_ia` y `_etiqueta_clinica`; imprimir correcciones sin prefijo «IA» sin modificar valores guardados.
- [x] A2. Ordenar el informe individual: identificación, resultado de IA, revisión y conclusión antes de imagen, hallazgos y datos técnicos.
- [x] A3. Conservar proporción de imagen y evitar encabezados aislados o páginas vacías con `KeepTogether`/`keepWithNext`.
- [x] A4. Formatear umbrales, cajas y regiones con etiquetas legibles; traducir roles conservando el código original.
- [x] A5. Mantener separada la nota de contenido, huella de archivo y firma digital en individual y consolidado.
- [x] A6. Pruebas focalizadas de formateadores, orden, etiquetas y consolidado.

## B. Conclusiones médicas

- [x] B1. Compactar el diálogo sin reducir fuentes ni objetivos interactivos; pie visible a 1366×768.
- [x] B2. Mostrar paciente, caso, ecografía y análisis; mover puntuación, fecha y modelo a detalles técnicos.
- [x] B3. Eliminar mensajes repetidos sobre conservación de la predicción original conservando uno en el formulario.
- [x] B4. Conservar borrador, validación y protección de cierre.
- [x] B5. Verificar identidad del autor en la reconciliación incierta y pruebas de conclusión ajena/propia.

## C. Fixtures e invariantes

- [x] C1. Corregir fechas del fixture `individual-normal` para que la generación sea posterior a las conclusiones incluidas.
- [x] C2. Ajustar clasificaciones globales y de nódulos a las reglas reales del backend y corregir geometría de fixtures válidos.
- [x] C3. Mantener escenarios de estrés explícitos y pruebas automatizadas de límites, índices, clases, probabilidades y cajas.
- [x] C4. No modificar el algoritmo de producción.

## D. Validación y entrega

- [x] D1. Ejecutar pruebas focalizadas front/back y gates estáticos de UI.
- [x] D2. Regenerar PDFs afectados y renderizar todas las páginas para inspección.
- [x] D3. Capturar formulario, corrección, confirmación y lectura en claro/oscuro en 1366×768, 1440×900 y 1920×1080.
- [x] D4. Revisión independiente, registro en OpenSpec y correcciones.
- [x] D5. Empaquetar y transferir ZIP a `~/Downloads/RPT/` del MacBook verificando SHA-256; cerrar recursos propios.
