# Evidencia P11 — cierre visual

Repositorio: `optimus-thy-operativo` · HEAD de partida `96ce77d` · cierre aprobado por revisión
externa el 2026-12-09. No se modificó backend, autenticación, tokens, logo, sidebar, ECharts ni
la identidad clara. El modo oscuro sigue siendo opcional.

## Cambios de P11

- `AuthLayout.tsx`: la ilustración visible del login carga con `loading="eager"` (antes `lazy`).
- `FiltrosPredicciones.tsx`: la opción `descarta` se rotula «Descarta»; el valor enviado sigue
  siendo `descarta` y `corrige` conserva «Corrige (difiere)».

## Causa raíz de la ilustración ausente en P10

El recurso nunca faltó: `public/images/thyroid-auth-hero.webp` (70 030 B, WebP 1122×1402,
SHA-256 `ae3f326a…`) es idéntico a la referencia original y está en `dist/images/` tras el build.
La respuesta HTTP fue 200 y el `<img>` tenía `complete: true` y máscara computada correcta.

La captura P10 se tomó inmediatamente después del `h1`. Con `lazy` + `decoding="async"` la
petición empezó a los 2473 ms y la imagen aún no estaba decodificada/pintada. A los 2,5 s
aparece completa. Con `eager` la petición empieza a los 529 ms, pero una captura inmediata
sigue sin pintarla: la captura fiable espera `img.decode()` y `document.fonts.ready`.

Capturas:

- `01-acceso-login-1440x900.png`: demo MSW con el guion P11.
- `02-acceso-login-build-1440x900.png`: build servido con `vite preview`.
- `05-diagnostico-login-sin-espera.png`: reproduce la ausencia de P10.
- `06-diagnostico-login-con-espera.png`: misma página 2,5 s después.

## Filtro Descarta

`03-investigacion-predicciones-descarta-1440x900.png` y
`04-investigacion-prediccion-descartada-detalle-1440x900.png`: 9 filas, 9 etiquetas
«Descartada», ninguna «Difiere» en la tabla y detalle con la explicación de que descartar no
establece una clase diagnóstica alternativa.

## Verificación

`bun run typecheck`, `bun run ui:check`, `bun run tamanos`, `bun run build`, ESLint dirigido y
la suite completa del frontend (`bun run test`: 61 archivos, 523 pruebas) en verde. La prueba
dirigida `auditoria-predicciones.test.tsx` pasó 7/7. La suite completa del catálogo Storybook no
se repitió por indicación expresa.

Los pendientes funcionales, científicos y de seguridad están en `PENDIENTES.md`.
