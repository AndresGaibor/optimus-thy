import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia } from '../../../api/resultados';
import type { ContextoClinicoConclusion } from '../conclusion/compartidos';
import { partesFechaHora } from '../resultadosFormato';

interface EntradaContextoConclusion {
  pacienteCodigo?: string | null | undefined;
  casoCodigo?: string | null | undefined;
  imagenes?: ImagenCaso[] | undefined;
  imagen?: ImagenCaso | null | undefined;
  analisisReferencia?: string | null | undefined;
  resultado: Inferencia | null;
}

/** Referencias legibles para el diálogo de conclusión, sin llamadas de identidad adicionales. */
export function contextoConclusionDesdeResultado({
  pacienteCodigo,
  casoCodigo,
  imagenes,
  imagen,
  analisisReferencia,
  resultado,
}: EntradaContextoConclusion): ContextoClinicoConclusion {
  const lista = imagenes ?? [];
  const imagenDelResultado =
    imagen ?? (resultado ? (lista.find((item) => item.id === resultado.imagen_id) ?? null) : null);
  const indice = imagenDelResultado
    ? lista.findIndex((item) => item.id === imagenDelResultado.id) + 1
    : null;
  const imagenReferencia =
    imagenDelResultado && indice !== null && indice > 0
      ? `Ecografía ${indice} de ${lista.length} · registrada el ${partesFechaHora(imagenDelResultado.creado_en).completa}`
      : imagenDelResultado
        ? `Imagen registrada el ${partesFechaHora(imagenDelResultado.creado_en).completa}`
        : null;
  const inferenciaReferencia = resultado
    ? analisisReferencia?.trim() || 'Análisis del resultado'
    : null;
  return {
    pacienteCodigo: pacienteCodigo ?? null,
    casoCodigo: casoCodigo ?? null,
    imagenReferencia,
    inferenciaReferencia,
  };
}
