# Proposal: p04-1-refinamiento-conclusiones-informes

## Why

Los informes individuales y consolidados mezclaban clasificaciones de IA con conclusiones
corregidas por el profesional, imprimían mapas técnicos como representaciones Python y
presentaban primero la imagen y los detalles técnicos en lugar del resultado clínico. El
diálogo de conclusión repetía avisos y desplazaba información secundaria al cuerpo principal,
y la reconciliación de respuestas inciertas atribuía al usuario actual una conclusión ajena si
coincidían categoría, corrección y observaciones. Los fixtures sintéticos tenían fechas,
clasificaciones y geometrías fuera del contrato real del backend.

## What Changes

- Separar en los PDF los formateadores de clasificación de IA y de clasificación registrada por
  el profesional; las correcciones se imprimen sin prefijo «IA» sin modificar valores guardados.
- Reordenar el informe individual: identificación, resultado de IA, estado de revisión y conclusión
  médica antes de la imagen, los hallazgos y los datos técnicos; mantener proporción de imagen y
  evitar encabezados aislados y páginas vacías.
- Formatear umbrales, cajas y regiones con etiquetas legibles, traducir roles conocidos conservando
  el código original y separar el identificador de contenido, la huella del archivo y la firma.
- Compactar el diálogo de conclusión sin reducir fuentes ni objetivos táctiles; mostrar paciente,
  caso, ecografía y análisis, mover puntuación, fecha y modelo a detalles técnicos y eliminar
  avisos repetidos sobre la conservación de la predicción original.
- Verificar la identidad del autor al reconciliar una respuesta incierta para no atribuir al usuario
  una conclusión registrada por otro profesional.
- Corregir fechas y demás invariantes de los fixtures sintéticos (límites de nódulos, índices,
  cajas, clases y clasificación/puntuación global) conforme a las reglas reales del backend, con
  pruebas automatizadas.

## Capabilities

### Modified Capabilities

- `reporte-consolidado`: formato legible, orden clínico del informe individual, separación de
  formateadores y aplicación de roles.
- `decisiones-medicas`: diálogo compacto, jerarquía de información, avisos únicos e identidad del
  autor en la reconciliación de respuestas inciertas.

### Added Capabilities

- `fixtures-clinicos`: invariantes automatizadas de los datos sintéticos usados en UI y PDF.

## Impact

Backend de reportes ReportLab y pruebas focalizadas; frontend de conclusión, contexto y pruebas
focalizadas; fixtures sintéticos de mocks y generador de evidencia PDF. No se modifica inferencia,
predicciones guardadas, algoritmo TI-RADS, datos históricos ni producción. Sin migraciones.
