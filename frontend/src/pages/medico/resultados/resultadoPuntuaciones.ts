import { esProbabilidadValida } from '../resultadosFormato';

const PORCENTAJE = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 });

/** Puntuación porcentual no normalizada; un valor menor que uno no se redondea a 100 %. */
export function formatearPuntuacion(valor: number | null | undefined): string {
  if (!esProbabilidadValida(valor)) return 'No disponible';
  const porcentaje = PORCENTAJE.format(valor * 100);
  return `${porcentaje === '100' && valor < 1 ? '<100' : porcentaje} %`;
}
