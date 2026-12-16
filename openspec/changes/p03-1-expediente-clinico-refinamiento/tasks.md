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

## Cierre técnico puntual

- [x] 5.1 Corregir la confirmación de atrás/adelante en `GuardiaFicha` para recorrer la entrada existente sin duplicar ni truncar el historial; pruebas de las cuatro combinaciones atrás/adelante × guardar/descartar y con entrada posterior.
- [x] 5.2 Eliminar el estado visual duplicado en `TarjetaEcografia` conservando la revisión del resultado anterior cuando el nuevo análisis falla; prueba de insignia única.
- [x] 5.3 Comunicar TI-RADS pendiente de validación clínica en informes PDF (inferencia y consolidado) cuando el caso tiene `tirads_puntaje`, y en el detalle de versiones de la ficha.
- [x] 5.4 Mantener la propuesta TI-RADS v2 inactiva y sin recalcular registros históricos (`P03-B19` sigue BLOCKED clínico).
- [x] 5.5 Corregir la referencia de evidencia de la matriz de aceptación y registrar en OpenSpec los resultados de las pruebas afectadas.
