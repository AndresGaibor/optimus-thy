# OPTIMUS-THY Operativo — instrucciones para agentes

Sistema clínico de tiroides con IA. frontend/ React+TS+Vite+Bun; backend/ Python 3.12+FastAPI+SQLAlchemy+Alembic+PostgreSQL; ia/ servicio separado; infra/ despliegue; contracts/openapi.json exportado por backend. docs/referencia/ es solo consulta: el mockup anterior no es fuente de verdad. Lee [mapa operativo](docs/agents/README.md) y únicamente los documentos pertinentes.

## Flujo y alcance
- Repo operativo de producción; académico ../optimus-thy-academico recibe PR adaptados, nunca copiar módulos/migraciones en bloque. ADR-012. OpenSpec manda; no duplicar plan con Superpowers.
- Linear Tesis es fuente de verdad (TES-nnn, HU/HT); aquí solo consulta y comentarios, académico cambia estados. GitHub código/PR/CI, no issues duplicados. Un PR por historia, rama/commit con identificador y requisito/Linear. main solo PR con CI verde. Historias >8 h se dividen. Ver docs/agents/flujo.md.
- Preserva cambios concurrentes; no tocar recursos ajenos. Antes de explorar: bun scripts/contexto.ts task <área>; owner <ruta> orienta verificación. No repetir lecturas, consultas ni gates sin motivo.

## Iteración y cierre
- Desde frontend: bun run check:iter --write src/ruta.ts src/ruta.test.tsx (sin --write solo comprueba; archivos propios explícitos). Agrupa formato, lint dirigido, tipos incrementales y pruebas afectadas. --test es focalizado y deja cobertura pendiente. Alternativas test:afectados --iter, typecheck:iter, lint:iter, format:iter. No repetir pasos vigentes; consulta recibo/log. Configuración/contratos/cambios inciertos escalan.
- Backend: Ruff dirigido, mypy app, pruebas focalizadas. scripts/test-backend-isolated.sh tests/<caso>.py desde raíz para PostgreSQL privado; sin_postgres solo casos revisados. No utilizar bases reales. Limitar concurrencia bajo carga. No eliminar tests para acelerar.
- Cierre: make check y CI completos, controles especializados de seguridad, datos, migraciones, contrato y UI aplicables. Recibos/cachés de iteración no sustituyen gates. Ver docs/agents/verificacion.md.

- En OCI usa `make mypy-iter`, `make mypy-status` y `bun run check:iter:status` (frontend) antes de repetir verificaciones. Los recibos son consultivos: no prueban igualdad de entorno o dependencias completas ni sustituyen gates. `make check-local` comparte el carril pesado de ElCáliz; usa el runner para no competir por las cuatro CPU. Código 75 significa espera de recursos agotada, no fallo del test.

## Seguridad y clínica (obligatorio)
- Solo datos sintéticos; nunca datos personales/clínicos reales ni secretos en repo, logs, errores, fixtures o herramientas externas. .env.example con valores de ejemplo. No pesos de modelos. Errores al cliente sin trazas, SQL ni rutas. No alterar inferencia clínica fuera de alcance.
- Revisar privacidad, permisos y auditoría ante cambios de acceso/identidad/datos. "Normal" = sin nódulo detectado (pendiente visto bueno del director); normal/benigno/maligno no dependen solo del color. Ver docs/agents/seguridad.md.
- Aislar servicios temporales con puerto y label únicos, trap/finally y comprobar limpieza. No prune global, borrar volúmenes, detener producción ni recursos ajenos. No desplegar sin autorización. DeepSeek principal.

## UI y evidencia
- DESIGN.md, tokens y frontend/src/design-system/ canónicos; sin controles HTML crudos, colores/espaciados literales, Tailwind arbitrario ni style={{}} fuera del sistema. No rediseñar por iniciativa propia.
- Antes de UI consulta catálogo local (consulta list/show) o MCP del checkout correcto; tipos/JSDoc/historias si falla. No inventar props ni reglas. Si falta API/regla funcional, pedir aclaración. CSF3, estados relevantes, play, cinco secciones JSDoc y ai-generated hasta revisión humana. Cambios UI: ui:check, tamanos, historias afectadas, accesibilidad y evidencia visual abierta; gate completo de catálogo al cierre. Ver docs/agents/visual.md.
- Prosa, código, docs y commits en español claro. No añadir dependencias para lo que hacen unas líneas.
