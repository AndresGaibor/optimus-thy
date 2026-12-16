import { esProbabilidadValida } from '../resultadosFormato';

/** Puntuación visible conservando el valor original cuando está fuera de rango. */
export function formatearPuntuacionAuditada(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return 'No disponible';
  if (!esProbabilidadValida(valor)) return `Fuera de rango (${String(valor)})`;
  return formatearPuntuacion(valor);
}

function formatearPorcentaje(valor: number, decimales: number): string {
  return new Intl.NumberFormat('es-EC', {
    maximumFractionDigits: decimales,
    useGrouping: false,
  }).format(valor * 100);
}

/** Puntuación porcentual no normalizada; un valor menor que uno nunca se redondea a 100 %. */
export function formatearPuntuacion(valor: number | null | undefined): string {
  if (!esProbabilidadValida(valor)) return 'No disponible';
  if (valor === 0) return '0 %';
  if (valor === 1) return '100 %';
  let decimales = 2;
  let porcentaje = formatearPorcentaje(valor, decimales);
  while (porcentaje === '100' && decimales < 12) {
    decimales += 1;
    porcentaje = formatearPorcentaje(valor, decimales);
  }
  return `${porcentaje === '100' ? '<100' : porcentaje} %`;
}
