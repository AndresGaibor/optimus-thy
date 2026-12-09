import type { FiltrosCohorte } from '../../../api/cohortes';
import { fechaCorta } from '../../../lib/fecha';
import { formatearNumero } from '../formato';

const CLAVES_CONOCIDAS: Record<string, true> = {
  edad_min: true,
  edad_max: true,
  tirads: true,
  bethesda: true,
  tipo_diagnostico: true,
  desde: true,
  hasta: true,
};

function valorLegible(clave: string, valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === '') return null;
  if (clave === 'desde' || clave === 'hasta') {
    const fecha = typeof valor === 'string' ? fechaCorta(valor) : null;
    return fecha
      ? `${clave === 'desde' ? 'Desde' : 'Hasta'} ${fecha}`
      : `${clave}: ${String(valor)}`;
  }
  if (clave === 'edad_min') return `Edad ≥ ${String(valor)}`;
  if (clave === 'edad_max') return `Edad ≤ ${String(valor)}`;
  if (clave === 'tirads') return `TI-RADS ${String(valor)}`;
  if (clave === 'bethesda') return `Bethesda ${String(valor)}`;
  if (clave === 'tipo_diagnostico') return `Diagnóstico: ${String(valor)}`;
  return `${clave}: ${String(valor)}`;
}

/** Criterios guardados como etiquetas breves, sin inventar campos del contrato. */
export function criteriosDe(filtros: FiltrosCohorte): string[] {
  const etiquetas: string[] = [];
  const edadMin = filtros.edad_min;
  const edadMax = filtros.edad_max;
  if (edadMin !== undefined && edadMax !== undefined) {
    etiquetas.push(`Edad ${edadMin}–${edadMax}`);
  } else if (edadMin !== undefined) {
    etiquetas.push(`Edad ≥ ${edadMin}`);
  } else if (edadMax !== undefined) {
    etiquetas.push(`Edad ≤ ${edadMax}`);
  }
  for (const clave of ['tirads', 'bethesda', 'tipo_diagnostico'] as const) {
    const valor = filtros[clave];
    if (!valor) continue;
    const etiqueta = valorLegible(clave, valor);
    if (etiqueta) etiquetas.push(etiqueta);
  }
  if (filtros.desde || filtros.hasta) {
    const desde = filtros.desde ? fechaCorta(filtros.desde) : null;
    const hasta = filtros.hasta ? fechaCorta(filtros.hasta) : null;
    if (desde && hasta) etiquetas.push(`${desde} – ${hasta}`);
    else if (desde) etiquetas.push(`Desde ${desde}`);
    else if (hasta) etiquetas.push(`Hasta ${hasta}`);
  }
  for (const [clave, valor] of Object.entries(filtros)) {
    if (CLAVES_CONOCIDAS[clave] || valor === undefined || valor === null || valor === '') {
      continue;
    }
    const etiqueta = valorLegible(clave, valor);
    if (etiqueta) etiquetas.push(etiqueta);
  }
  return etiquetas.length ? etiquetas : ['Sin criterios'];
}

/** Texto sobre el que se aplica la búsqueda local de cohortes. */
export function textoBuscable(nombre: string, filtros: FiltrosCohorte): string {
  return [nombre, ...criteriosDe(filtros)].join(' ').toLocaleLowerCase('es');
}

/** Tamaño de la cohorte con unidad explícita. */
export function casosDe(total: number): string {
  return `${formatearNumero(total)} ${total === 1 ? 'caso' : 'casos'}`;
}
