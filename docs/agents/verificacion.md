# Verificación por alcance

Desde frontend, para archivos TS/TSX propios y explícitos:

```bash
bun run check:iter --write src/ruta.ts src/ruta.test.tsx
bun run check:iter src/ruta.ts --test src/test/caso.test.tsx
bun run test:afectados --iter
```

El primero agrupa Prettier, ESLint dirigido, TypeScript incremental y pruebas afectadas; sin --write no modifica archivos. --test es focalizado y deja pendiente la cobertura afectada. No repetir pasos ya ejecutados con las mismas entradas y entorno; consultar el recibo y log de la fase fallida. Los recibos no certifican equivalencia del entorno ni sustituyen gates finales.

`typecheck:iter`, `lint:iter`, `format:iter` son cachés locales para iteración. Cambios de configuración, dependencias, contratos, compilador o alcance incierto requieren comprobaciones completas. `test:perfil` usa dos workers y JUnit único; no repetir pruebas para medir si ya hay informe. El selector --branch conserva la semántica histórica respecto a HEAD local, no representa toda la rama remota. Cambios compartidos escalan.

Backend: Ruff sobre archivos explícitos, mypy app con caché nativa, pruebas focalizadas. `scripts/test-backend-isolated.sh tests/test_permisos.py` desde raíz crea PostgreSQL temporal privado, rechaza backend/.env, emite tiempos y JUnit; OPTIMUS_TEST_PYTHON permite elegir intérprete absoluto. `python -m pytest -m sin_postgres` desde backend solo para casos revisados y marcados. No añadir esa marca por velocidad sin comprobar dependencias.

Al cerrar PR: `make check` y CI en verde, más controles especializados de privacidad, seguridad, migraciones, contrato y evidencia visual según alcance. No omitir pruebas ni reutilizar resultados de integración como gate fresco. En OCI 4 vCPU, evita gates simultáneos; dos workers Vitest para iteración bajo carga. No ejecutar gates de código solo para una edición documental; CI exigido por PR permanece.

Para el gate completo individual del frontend: lint, format:check, typecheck, test, build; UI añade ui:check, tamanos, catalogo:test y catalogo:build. Backend: Ruff formato/check, mypy app y Pytest con DB de prueba cuando corresponda. Make check conserva los comandos canónicos; no mantener una segunda implementación del gate.
