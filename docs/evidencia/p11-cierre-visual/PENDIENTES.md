# Pendientes tras P11

Separados por naturaleza. Ninguno se corrigió en P11: el cierre fue visual y no debe ampliarse
sin un defecto concreto.

## Funcionales (backend y contratos)

1. Correlación persistente trabajo→inferencia: hoy no hay vínculo definitivo tras recargar; no
   deducir éxito desde el último resultado.
2. Fixture real de error en `GET trabajos`: el estado de consulta sin confirmar no se reprodujo
   con el MSW de P09; probar la reconciliación con la respuesta real.
3. Contrato de límites temporales y zona horaria del tablero y la auditoría: las fechas visibles
   no garantizan equivalencia entre endpoints.
4. Confirmar con backend el significado operativo de `revisada` y su actualización al registrar
   una conclusión.

## Científicos y validación clínica

1. «Normal» = «sin nódulo detectado» sigue pendiente del visto bueno del director.
2. Validación clínica de umbrales, métricas y comparación de modelos: las capturas no certifican
   resultados ni sustituyen esa revisión.
3. Toda métrica mostrada debe conservar el rótulo de demostración sintética mientras no provenga
   de datos validados.

## Seguridad y preparación de producción

1. Cabeceras HTTP: CSP, anti-clickjacking, COEP/COOP/CORP, Permissions-Policy y
   X-Content-Type-Options figuran como hallazgos en `docs/cumplimiento/zap/zap.json`.
2. nginx: versión con vulnerabilidades conocidas y fuga de versión en la cabecera `Server`.
3. Autorización por rol en el backend real: los mocks no prueban permisos ni aislamiento entre
   instituciones.
4. Revisión de dependencias y escaneo final durante el hardening; no desplegar sin autorización
   ni certificar producción a partir de estas capturas.

La siguiente etapa es hardening funcional y preparación para producción, no otro rediseño.
