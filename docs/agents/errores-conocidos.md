# Recuperación de errores

Recetas verificadas localmente, no sustituyen diagnóstico.

- PostgreSQL no disponible: usar runner aislado; verificar disponibilidad real y recibo de limpieza, no sleep ciego ni destruir contenedor ajeno.
- Typecheck lento: typecheck:iter para iteración; si cambia herramienta/configuración/dependencias o hay duda, typecheck completo. No repetir después de check:iter con mismas entradas.
- Vitest lento por entorno: elegir Node únicamente para casos lógicos revisados; conservar jsdom/Storybook donde se requiere. Consultar JUnit antes de optimizar.
- Storybook: consulta local del checkout antes de levantar servidor; no deducir IDs. En caso de error de herramienta comprobar CLI instalada, tipos y documentación oficial/Context7 de la versión.
- Fallo de edición: releer ancla concreta y corregir; no reintentar misma sustitución sin nueva evidencia.
- Fallo de runner: revisar primer paso con exit_code distinto de cero y su log privado; no volver a ejecutar todo sin cambios.

Registro histórico funcional: [registro de errores](../pruebas/registro-de-errores.md). No guardar secretos ni salidas efímeras como memoria permanente.
