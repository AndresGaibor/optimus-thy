# Verificación: p04-conclusiones-medicas-informes-exportacion

## Base y alcance

- Base de la línea evaluada: `6fe9824` (`fix(P03.1): cerrar guardia, tarjetas y aviso TI-RADS`).
- Cambio implementado directamente en `main`; sin ramas, pull requests ni worktrees; sin push ni despliegue.
- Datos y fixtures exclusivamente sintéticos. `P03-B19` permanece bloqueado clínicamente y la propuesta TI-RADS v2 no se activa.

## Resultados ejecutados

| Gate | Resultado | Evidencia |
|---|---|---|
| Backend completo aislado | **902 passed, 0 failed** en 516.13 s; `exit_code=0`, `cleanup_ok=true` | `logs/backend-full.log`, `logs/backend-full-receipt.json`, `logs/backend-full-pytest.xml` |
| Reintento del caso inestable | El primer intento completo tuvo 1 fallo de timing preexistente (`test_hu001_usuario_inexistente_tambien_paga_el_costo_del_hash`); pasó aislado y la suite completa posterior pasó 902/902 | `logs/backend-full-intento1.log`, `logs/backend-hu001-reintento-receipt.json`, `logs/backend-full.log` |
| Backend estático | `ruff format --check`, `ruff check`, `mypy app` PASS | `logs/backend-format.log`, `logs/backend-ruff.log`, `logs/backend-mypy.log` |
| Frontend completo | **80 archivos / 668 tests passed** | `logs/frontend-full-test.log` |
| Frontend estático | `lint` 0 errores (14 warnings preexistentes), `format:check`, `typecheck`, `ui:check`, `tamanos` PASS | `logs/frontend-lint.log`, `logs/frontend-format.log`, `logs/frontend-typecheck.log`, `logs/frontend-ui-check.log`, `logs/frontend-tamanos.log` |
| Build Vite | PASS; solo aviso informativo de chunk ECharts > 500 kB | `logs/frontend-build.log` |
| E2E Vite/MSW/Playwright | **20/20 verificaciones**, 16 capturas PNG, 12 HTML, `axe=[]` en formulario/lectura/exportación, sin UUID visible | `after/ui/ui-manifest.json`, `after/ui/logs/p04-aceptacion.log`, `after/ui/screenshots/`, `after/ui/html/` |
| PDFs reales | **8 PDFs, 22 páginas** renderizadas a PNG y extraídas a texto; `todos_ok=true`; pies y límites verificados en todas las páginas | `after/pdf-manifest.json`, `after/pdf/`, `fixtures/generar_pdfs.py`, `logs/pdf-generacion.log` |
| OpenSpec strict | Válido | `logs/openspec-strict.log` |
| Revisión independiente | 3 hallazgos corregidos; re-revisión `overall_correctness: correct`, 3/3 ADDRESSED | `review/revision-independiente.md` |
| Regresión P02/P03 | Incluidas en las suites completas frontend/backend y en `tests/frontend/` | `logs/frontend-full-test.log`, `logs/backend-full.log` |

## Criterios y bloqueos

- Los 73 criterios de `05-matriz-aceptacion.csv` quedan documentados con estado y evidencia en `matriz-aceptacion.csv`.
- `P04-V10` acredita que `P03-B19` sigue registrado como bloqueo clínico: no se recalcula TI-RADS ni se activa v2.
- La política de permisos de exportación se mantiene en `paciente.leer` y se documenta como decisión de gobernanza sin ampliar accesos.
