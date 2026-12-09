/** Formato común de los agregados de investigación. */

export const SIN_DATO = '—';

const NUMERO = new Intl.NumberFormat('es-EC');
const PORCENTAJE = new Intl.NumberFormat('es-EC', {
  style: 'percent',
  maximumFractionDigits: 1,
});

/** Conteo entero con separador local. */
export function formatearNumero(valor: number): string {
  return NUMERO.format(valor);
}

/** Proporción ya calculada como tanto por uno; `null` se muestra como guion. */
export function formatearPorcentaje(valor: number | null): string {
  return valor === null ? SIN_DATO : PORCENTAJE.format(valor);
}

/** Cociente seguro: sin denominador no hay métrica. */
export function proporcion(parte: number, total: number): number | null {
  return total > 0 ? parte / total : null;
}

/** Nombre legible de una decisión médica registrada. */
export function etiquetaDecision(decision: string): string {
  switch (decision) {
    case 'acepta':
      return 'Acepta';
    case 'corrige':
      return 'Corrige';
    case 'descarta':
      return 'Descarta';
    case 'pendiente':
      return 'Pendiente';
    default:
      return decision;
  }
}
