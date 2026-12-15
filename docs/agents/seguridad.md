# Seguridad, privacidad y clínica

No secretos, PHI ni datos personales o clínicos reales en logs, errores, prompts, fixtures o commits. Usar solo pacientes sintéticos. Errores al cliente sin trazas, SQL ni rutas internas. No versionar pesos de modelos ni modificar inferencia clínica fuera de alcance. No transmitir datos sensibles a herramientas externas. Revisar permisos, auditoría y contrato si afectan información clínica, identidad o acceso.

Fuentes: [evaluación de privacidad](../cumplimiento/evaluacion-impacto-privacidad.md), [búsqueda de identidad](../cumplimiento/revision-privacidad-busqueda-identidad-p02.1.md), [riesgo de reidentificación](../cumplimiento/riesgo-reidentificacion.md), [informe de seguridad](../cumplimiento/informe-seguridad.md), [incidentes](../cumplimiento/plan-respuesta-incidentes.md), [cookies y origen](../adr/ADR-015-cookie-strict-origin.md), [límites y cabeceras](../adr/ADR-021-limites-y-cabeceras.md).

No debilitar permisos, privacidad, fixtures de integración ni controles para acelerar. Producción fuera del alcance de tests. Recursos temporales propios únicamente, puerto/label únicos, trap/finally, comprobar limpieza. No prune, borrar volúmenes ajenos ni bajar Compose de producción. Mantener evidencia privada. La regla clínica "Normal" significa sin nódulo detectado, pendiente visto bueno del director.
