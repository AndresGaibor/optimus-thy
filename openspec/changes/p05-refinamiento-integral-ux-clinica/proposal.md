# Proposal: p05-refinamiento-integral-ux-clinica

## Why

La auditoría clínica `OPTIMUS-THY-AUDITORIA-CLINICA-0cb8379` detectó que el espacio clínico
permitía presentar acciones de escritura con una sesión de solo lectura (`CON-04`), no advertía
datos de inferencia incompletos o contradictorios, truncaba identificadores de caso e historial,
y ofrecía dos experiencias distintas para revisar y concluir un caso. Además, la conclusión
abría un modal que bloqueaba la ecografía, los detalles técnicos desplazaban la acción principal,
el visor no permitía opacidad 0 % ni pantalla completa nativa y la navegación de miniaturas no
facilitaba saltos en casos con muchas imágenes.

## What Changes

- P05.1 Seguridad y coherencia: propagar permisos de escritura de conclusión con criterio
  fail-closed, unificar la comprobación en frontend y mantener la autorización 403 del backend;
  añadir validación explícita de datos incompletos, inválidos y contradictorios sin recalcular
  ni ocultar valores originales; distinguir divergencias válidas global/nódulo; no truncar
  identificadores clínicos esenciales; mantener bloqueado TI-RADS v2.
- P05.2 Arquitectura y composición: compartir los componentes y el espacio de revisión clínica
  entre Resultados del caso y Análisis de IA; conservar rutas y enlaces; compactar encabezados;
  agrupar informes como acciones secundarias; eliminar duplicidad y scroll horizontal; resolver
  el zoom al 125 % sin ocultar contenido con overflow indebido.
- P05.3 Visor ecográfico: mantener controles directos y solo vistas aplicables; opacidad 0-100 %;
  conservar zoom/desplazamiento al alternar vistas compatibles; restablecer encuadre al cambiar
  de ecografía; mejorar comparación y ampliación; incorporar pantalla completa nativa con
  degradación; mejorar navegación con 1, 3, 10, 20 y 30 ecografías; separar historial de análisis
  de la selección de ecografía; no repetir el modelo en cada miniatura; revisar anotaciones sin
  alterar imágenes, máscaras, coordenadas ni geometría clínica.
- P05.4 Conclusión médica: sustituir el modal de redacción por un panel integrado en la columna
  clínica que mantiene la ecografía interactiva; preservar contexto, borrador, confirmación
  explícita, concurrencia, reintentos e idempotencia; diferenciar conclusión pendiente,
  registrada, no disponible y solo lectura; humanizar roles internos; verificar autor conforme al
  contrato y permisos.
- P05.5 UX Writing y sistema de diseño: unificar títulos, acciones, botones, foco, hover, disabled
  e iconografía; eliminar repeticiones y avisos permanentes sin información; conservar
  advertencias clínicas y de privacidad; revisar jerarquía de ficha, cronología y consentimientos.
- P05.6 Validación: evidenciar con Vite, MSW y Playwright en 1366×768, 1440×900, 1920×1080,
  zoom 125 %, claro/oscuro, Chromium y WebKit; regenerar todos los PDF desde el commit resultante.

## Capabilities

### Added Capabilities

- `coherencia-datos-clinicos`: validación explícita de salidas de inferencia sin recalcular ni
  modificar datos originales.
- `espacio-revision-compartido`: revisión clínica compartida entre Resultados del caso y Análisis
  de IA con selección unificada y composición adaptable al zoom.

### Modified Capabilities

- `visor-imagenes`: controles directos, opacidad 0-100 %, pantalla completa, navegación de
  miniaturas y conservación de encuadre.
- `resultados-inferencia`: permisos fail-closed, datos incoherentes visibles y acciones
  secundarias agrupadas.
- `decisiones-medicas`: panel integrado no modal, estados diferenciados, roles humanizados y
  autorización verificada en frontend y backend.

## Impact

Frontend React/TypeScript, estilos de tokens, pruebas Vitest y scripts E2E de evidencia; pruebas
focalizadas de backend para autorización de decisiones; fixtures sintéticos; generador de PDFs
y documentación OpenSpec. No se altera la inferencia clínica, la geometría de imágenes o
máscaras, el algoritmo TI-RADS v2 bloqueado, el contrato OpenAPI ni se despliega a producción.
