# Tasks: p03-expediente-clinico-operativo

## Preparación y reproducciones

- [x] 1.1 Reproducir CL-01..CL-08 con pruebas reales (frontend MSW y API backend aislado).
- [x] 1.2 Crear fixtures sintéticos válidos, negativos etiquetados y escenarios P03.

## P03-A — Paciente, creación y estructura

- [x] 2.1 Implementar idempotencia en `POST /pacientes/{id}/casos` con migración aditiva y pruebas de carreras/no-op/archivado.
- [x] 2.2 Hacer «Nuevo caso» acción primaria en detalle activo; bloquear doble envío, reconciliar respuesta incierta y navegar al ID exacto (`P03-A01..A08`).
- [x] 2.3 Consolidar encabezado, breadcrumb y contexto; conservar `?tab`/`?inferencia`; retirar contador de documentos sin API (`P03-A09..A11`).
- [x] 2.4 Separar exportación del paciente en diálogo con alcance y confirmación (`P03-A12`).

## P03-B — Ficha clínica

- [x] 3.1 Elevar borrador/baseline a contexto por caso e implementar guardia de pestañas, enlaces, popstate y beforeunload (`P03-B03..B08`).
- [x] 3.2 Separar PATCH e historial, reconciliar PATCH incierto y añadir control de versión 409 (`P03-B09..B12`).
- [x] 3.3 Rediseñar encabezado y secciones de ficha: estado, guardar, edad derivada, matriz de laboratorio, cero vs ausente, fecha local, focos excluyentes y validación (`P03-B01, B02, B13..B16, B21`).
- [x] 3.4 Mostrar puntaje pendiente durante edición y diferenciar categoría registrada; registrar discrepancia TI-RADS como BLOCKED clínico (`P03-B17..B20`).

## P03-C/D — Ecografías, consentimientos, cronología y documentos

- [x] 4.1 Tarjetas de ecografía, estados diferenciados, acción principal, navegación exacta sin iniciar trabajo y selector de resultados legible (`P03-C01..C10`).
- [x] 4.2 Consentimiento explícito, estado habilitante, evidencia y revocación con consecuencias reales (`P03-C12..C16`).
- [x] 4.3 Cronología con `id` estable en backend y sin deduplicación por texto (`P03-D01..D03`).
- [x] 4.4 Retirar accesos ficticios de documentos y verificar exportación autorizada/auditada (`P03-D04..D06`).

## P03-E — Verificación y entrega

- [x] 5.1 Pruebas focalizadas backend/frontend, regresiones P02.1–P02.3, lint, typecheck, build y OpenSpec strict.
- [x] 5.2 Capturas reales 1366x768, 1440x900 y 1920x1080 en claro/oscuro con Vite/MSW/Playwright; teclado, foco, zoom y axe.
- [x] 5.3 Cumplimentar matriz P03 con evidencia verificada y decisiones clínicas pendientes.
- [ ] 5.4 Empaquetar `OPTIMUS-THY-P03-DELIVERY-<commit>.zip`, transferir a MacBook y verificar SHA-256. (Bloqueado: MacBook `100.69.241.51` offline en Tailscale al 2026-12-16T00:49Z; ZIP y SHA-256 local listos.)
