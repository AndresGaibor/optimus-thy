import type { Inferencia, NoduloInferencia } from '../../../api/resultados';

interface SeleccionNodulo {
  inferencia: string;
  indice: number;
}

/**
 * Nódulo visible del análisis: el elegido por el usuario o el primero.
 * La selección de otro análisis no se reutiliza.
 */
export function noduloSeleccionado(
  resultado: Inferencia | null,
  seleccion: SeleccionNodulo | null,
): NoduloInferencia | null {
  if (!resultado) return null;
  return (
    resultado.nodulos.find(
      (item) => seleccion?.inferencia === resultado.id && item.indice === seleccion.indice,
    ) ??
    resultado.nodulos[0] ??
    null
  );
}
