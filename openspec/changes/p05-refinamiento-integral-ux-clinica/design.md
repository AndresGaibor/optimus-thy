# Design: p05-refinamiento-integral-ux-clinica

## Context

El espacio clínico ya comparte `ResultadoArtefactos`, `ResultadoNodulo` y
`ResultadoConclusion` entre la pestaña Resultados del caso y el flujo Análisis de IA, pero cada
pantalla resolvía permisos, contexto y acciones por su cuenta. La conclusión usaba `Dialog`,
`ConclusionSeleccionada` asumía escritura por defecto y `DetalleTecnico` expandía contenido en
la columna derecha. El visor ya usa `useVistaEcografia` compartido entre representaciones.

## Goals / Non-Goals

- Goals: fail-closed en permisos, alertas explícitas de coherencia sin tocar datos originales,
  un solo panel de conclusión integrado y no modal, composición accesible a 125 % de zoom,
  visor con opacidad 0-100 % y pantalla completa, navegación completa de miniaturas y evidencia
  reproducible.
- Non-Goals: cambiar contrato de inferencia, geometría, clasificaciones, TI-RADS v2, backend de
  inferencia, despliegue a producción o añadir dependencias npm.

## Decisions

1. **Permisos derivados en un helper único (`src/session/permisos.ts`)**.
   `puedeEscribirConclusion(permisos)` exige `inferencia.ejecutar`; sesión ausente equivale a
   sin permiso. `VistaDelCaso` y `ResultadoInferencia` pasan el booleano; `ConclusionMedica` y
   `ConclusionSeleccionada` usan `false` por defecto. El backend conserva `require_permission`
   como autoridad final y se cubre con pruebas 403.
2. **Validador puro `evaluarCoherenciaInferencia`** en `pages/medico/resultados/coherenciaDatos.ts`.
   Devuelve códigos y mensajes legibles sin mutar la inferencia. Detecta clase no reconocida,
   probabilidades nulas/fuera de rango/suma incompatible, clase de nódulo contraria a su
   probabilidad dominante, resultado `sin_nodulo` con nódulos, nódulos ausentes con resultado,
   confianza global inválida, dimensiones/cajas incompletas o fuera de marco, `imagen_id` ausente
   y contradicciones global/nódulos solo cuando son incompatibles con la regla de agregación;
   una divergencia válida (global maligno con nódulo benigno coexistente) no se marca.
3. **Conclusión integrada**: `ConclusionVista` deja de usar `Dialog` y renderiza una región
   `section` con `aria-labelledby`, conservando todos los pasos, `PieConclusion`, aviso de cierre
   y foco en errores. `ConclusionSeleccionada` muestra el panel expandido en la misma columna;
   el visor de la izquierda sigue siendo interactivo porque no hay overlay ni focus trap.
   Se conservan `useEstadoConclusion`, `useEnvioConclusion` y la reconciliación de autor.
4. **Detalles técnicos no desplazan la acción**: `DetalleTecnico` abre el contenido en un
   `Dialog side="right"` con scroll interno; el botón disparador permanece en su posición y el
   contenido técnico conserva IDs completos y copia.
5. **Composición adaptable**: el breakpoint de dos columnas baja a 760 px de contenedor con
   columna clínica `minmax(300px, 380px)` y alturas de lienzo acotadas por `dvh`; en zoom 125 %
   (1152 CSS) el resultado y la conclusión permanecen en el primer viewport. El contexto usa
   selectores de ancho completo con texto completo visible y `title`.
6. **Visor**: `ResultadoControles` mantiene botones directos (`SegmentedControl`), opacidad
   `min=0`, solo vistas disponibles. `ResultadoHerramientas` añade botón de pantalla completa
   nativa (`requestFullscreen`/`exitFullscreen`) con detección de disponibilidad y `aria-pressed`.
   `InferenciaSeleccionImagen` añade controles anterior/siguiente y saltos de 1/3/10/20/30 para
   miniaturas, con desplazamiento de la activa a la vista. El historial se mantiene separado de
   la tira de ecografías.
7. **Anotaciones**: no se modifica ningún archivo de imagen, máscara ni coordenada; la etiqueta
   de cada caja se acota dentro del viewBox para evitar recortes en los bordes sin cambiar la
   geometría clínica ni la correspondencia 1:1 de las cajas.

## Risks / Trade-offs

- Quitar el modal de conclusión puede duplicar contenido en pantallas estrechas: mitigado con
  panel condicional y layout en columna única.
- Validar coherencia con reglas de agregación puede marcar fixtures antiguos: mitigado con
  pruebas explícitas de divergencias válidas y fixtures sintéticos existentes.
- Pantalla completa no está disponible en todos los motores/entornos: el botón se oculta o
  degrada a ampliación y se registra la limitación en evidencia.

## Migration Plan

Sin migración de datos ni cambios de contrato. Rollback: revertir el commit de la rama main;
no hay estado persistido nuevo.
