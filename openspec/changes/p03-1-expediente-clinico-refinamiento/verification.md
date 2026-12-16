# Verificación P03.1

Base: `3ae38d1d261f678c28b015bde5c0ea763cb4b84e`.

| Gate | Resultado | Evidencia |
|---|---|---|
| Frontend completo | 79 archivos / 655 tests PASS | `bun run test` |
| Frontend focalizado P03.1 | 6 archivos / 60 tests PASS | `vitest run p03-ficha p03-ecografias-cronologia exportacion-paciente ficha-caso p031-guardia p031-encabezado` |
| Backend completo aislado | 893 passed, 0 skipped, 0 failed; `cleanup_ok: true` | `scripts/test-backend-isolated.sh -q` (JUnit privado) |
| Backend focalizado final | 13 passed en `test_ficha_cierre.py` y `test_p03_casos_ficha_cronologia.py` | PostgreSQL desechable aislado |
| Backend estático | `ruff format --check`, `ruff check`, `mypy app` PASS (81 files) | comandos locales |
| Frontend estático | lint 0 errores (12 warnings preexistentes), format, typecheck, `ui:check`, `tamanos` PASS | comandos locales |
| Build Vite | PASS (aviso informativo de tamaño de chunk ECharts) | `bun run build` |
| E2E P03/P03.1 | 75/75 PASS; 41 capturas únicas, 0 nombres duplicados; 0 violaciones axe en 3 vistas | `bun e2e/p03-aceptacion.ts --base http://127.0.0.1:6121 --salida test-results/p031/after` |
| OpenSpec | `openspec validate p03-1-expediente-clinico-refinamiento --strict` válido | CLI OpenSpec |
| Revisión independiente | Hallazgo de concurrencia corregido y confirmado ADDRESSED | `review/revision-independiente.md` |

## Cierre técnico puntual

Fecha: 2026-12-15 (UTC). Cambios sobre `main`, sin ramas ni worktrees.

| Prueba afectada | Resultado | Comando |
|---|---|---|
| Guardia de ficha (atrás/adelante × guardar/descartar, 7 casos) | 7/7 PASS | `bunx vitest run src/test/p031-guardia.test.tsx` |
| Ecografías y cronología (incluye insignia única y fallo con resultado anterior) | 18/18 PASS | `bunx vitest run src/test/p03-ecografias-cronologia.test.tsx` |
| Panel de ficha y detalle de versiones TI-RADS | 15/15 PASS | `bunx vitest run src/test/ficha-caso.test.tsx` |
| Frontend afectado combinado | 3 archivos / 40 tests PASS | `bunx vitest run` de los tres archivos |
| Backend reportes y consolidado (incluye aviso P03-B19 en PDF) | 10/10 PASS, 0 skipped; `cleanup_ok: true` | `scripts/test-backend-isolated.sh -q tests/test_reportes.py tests/test_reporte_consolidado.py` |
| Estáticos afectados | lint, format, typecheck, `ui:check`, `tamanos`, `ruff format --check`, `ruff check`, `mypy app` PASS | comandos locales posteriores a la última edición |
| OpenSpec strict | Válido | `openspec validate p03-1-expediente-clinico-refinamiento --strict` |

### Decisiones del cierre

- **GuardiaFicha:** al confirmar una popstate se restaura la entrada actual y, tras guardar o descartar, se ejecuta `history.go(delta)` sobre la entrada existente. No se usa `navigate()` en popstate confirmada; se preserva la pila completa y se evita duplicar entradas o truncar las futuras.
- **Tarjetas de ecografía:** una tarjeta con resultado muestra una sola insignia de estado; si el nuevo análisis falla, se muestra «No disponible» en la cabecera y se conserva la revisión del resultado anterior como información distinta.
- **TI-RADS en consumidores:** el detalle de versiones muestra el aviso P03-B19 si el campo cambiado es `tirads_puntaje`; los reportes PDF de inferencia y consolidado incluyen el aviso cuando el caso tiene `tirads_puntaje` guardado y no recalculan nada. El export JSON/CSV no incluye el puntaje clínico.
- **P03-B19:** no se activó `acr-2017-protocolo-v2` ni se modificó `_puntaje_tirads`; no se recalcularon registros históricos.

## Notas

- La revisión independiente encontró que cierre/reapertura no avanzaban el token de concurrencia. Se añadió `FichaClinica.transiciones_version` (migración `0033`) y se amplió la prueba de token obsoleto; la re-revisión confirmó `correct`.
- `P03-B19` permanece **BLOCKED clínico**: no se modificó el algoritmo vigente ni se recalcularon fichas históricas. La propuesta v2 está en `backend/app/tirads_propuesta.py`, inactiva y con pruebas exhaustivas; su activación requiere aprobación del responsable clínico y migración versionada.
- El zoom 200 % se evaluó como viewport CSS equivalente (`720x450` con `deviceScaleFactor: 2`), no como zoom nativo del navegador.
- No se desplegó producción ni se hizo push.
