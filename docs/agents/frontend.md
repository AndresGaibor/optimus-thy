# Frontend

React, TypeScript, Vite y Bun según package.json y lockfile. Ubica componentes exportados en frontend/src/design-system/index.ts, páginas en frontend/src/pages y API en frontend/src/api. El contrato OpenAPI se exporta del backend a contracts/openapi.json. No editar a mano el schema generado; consulta scripts de generación.

Para descubrir archivos: `bun scripts/contexto.ts task pacientes` desde raíz. Para iteración: `bun run check:iter` desde frontend, con rutas explícitas. No inferir props ni inventar estados. Diseño y accesibilidad: [visual](visual.md). Datos sintéticos; normal/benigno/maligno nunca solo color; "Normal" significa sin nódulo detectado, pendiente visto bueno del director.

Vitest: solo los casos puramente lógicos revisados usan `// @vitest-environment node`; interfaz mantiene jsdom e historias navegador real. Los casos de integración no se recortan por rendimiento. Si dudas de API, comprobar versión instalada y tipos primero; Context7 para comportamiento no resuelto, nunca enviar datos clínicos o código privado innecesario.
