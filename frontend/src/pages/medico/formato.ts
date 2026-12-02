import { fechaCorta } from '../../lib/fecha';

/** Fecha local para tablas clínicas; si la fecha no es válida se muestra tal cual. */
export function formatearFecha(fechaIso: string): string {
  return fechaCorta(fechaIso) ?? fechaIso;
}
