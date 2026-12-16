# Tasks: p03-1-expediente-clinico-refinamiento

## Interfaz y UX

- [x] 1.1 Compactar encabezado del caso, integrar resumen y destacar «Ver identidad» autorizado con prueba.
- [x] 1.2 Implementar cuatro secciones `Disclosure` independientes en la ficha conservando borrador y sin solicitudes al navegar.
- [x] 1.3 Mantener barra de guardado/indicador visibles; abrir sección con error y enfocar primer campo inválido (cliente y servidor).
- [x] 1.4 Trasladar exportación del paciente a `ActionsMenu` conservando permiso, confirmación y auditoría.
- [x] 1.5 Añadir acceso visible a la conclusión médica desde Resultados del caso sin duplicar P02.3.

## Lógica e integridad

- [x] 2.1 Endurecer `GuardiaFicha` y probar atrás/adelante/cancelación reiterada/navegación entre casos/recarga.
- [x] 2.2 Normalizar reconciliación de PATCH (decimales, nulos, listas, booleanos) y conflictos concurrentes.
- [x] 2.3 Conservar incertidumbre de consentimiento al cerrar/reabrir y permitir reconciliación explícita sin duplicar.
- [x] 2.4 Añadir `version_esperada` a cierre/reapertura, manejar 409 y evitar cerrar con borrador/estado no verificado.

## TI-RADS

- [x] 3.1 Mantener P03-B19 bloqueado, evitar recálculo en PATCH no TI-RADS y advertir en UI que no está validado clínicamente.
- [x] 3.2 Añadir módulo de propuesta versionada v2 y pruebas exhaustivas de combinaciones sin activarlo.
- [x] 3.3 Documentar validación clínica pendiente y medidas de protección.

## Evidencias y entrega

- [x] 4.1 Corregir nombres duplicados de capturas y ampliar E2E P03.1.
- [x] 4.2 Ejecutar pruebas afectadas, regresiones, lint, typecheck, build y OpenSpec strict.
- [x] 4.3 Revisión independiente y correcciones.
- [x] 4.4 Generar capturas reales claro/oscuro 1366×768/1440×900/1920×1080, matriz, ZIP y transferir con SHA-256 verificado.
