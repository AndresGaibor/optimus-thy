# Mapa operativo para agentes

Fuente de verdad de instrucciones: AGENTS.md → CLAUDE.md. Este índice evita cargar todos los documentos. Ejecutar `bun scripts/contexto.ts task <área>` antes de explorar; usar `owner <ruta>` para elegir verificación y `test <ruta>` para encontrar candidatos por nombre. No acredita cobertura.

- [Verificación e iteración](verificacion.md): comandos, recibos, cachés y cierre.
- [Frontend](frontend.md): componentes, API y pruebas.
- [Backend](backend.md): persistencia, contratos y pruebas aisladas.
- [Visual](visual.md): catálogo, historias y evidencia.
- [Seguridad](seguridad.md): límites clínicos, privacidad y escalación.
- [Errores conocidos](errores-conocidos.md): recetas comprobadas, no supuestos.
- [Flujo de trabajo](flujo.md): Linear, OpenSpec, PR y separación académico/operativo.

ADR y requisitos vigentes prevalecen sobre ejemplos históricos. La carpeta referencia es solo consulta; no copiar implementación del mockup. Consulta también [operación](../operacion/README.md), [matriz de pruebas](../pruebas/matriz-de-pruebas.md) y [registro de errores](../pruebas/registro-de-errores.md).
