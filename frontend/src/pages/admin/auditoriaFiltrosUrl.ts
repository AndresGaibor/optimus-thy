import type { FiltrosBitacora } from '../../api/auditoria';
import type { FiltrosAuditoria } from './AuditoriaFiltros';

/** Tamaños de página ofrecidos por la bitácora. */
export const LIMITES_PAGINA = [25, 50, 100] as const;
export type LimitePagina = (typeof LIMITES_PAGINA)[number];
export const LIMITE_POR_PAGINA: LimitePagina = 50;

/** Lee los filtros de auditoría desde la URL; los ausentes quedan vacíos. */
export function filtrosDeUrl(parametros: URLSearchParams): FiltrosAuditoria {
  return {
    usuario: parametros.get('usuario') ?? '',
    accion: parametros.get('accion') ?? '',
    recurso: parametros.get('recurso') ?? '',
    desde: parametros.get('desde') ?? '',
    hasta: parametros.get('hasta') ?? '',
  };
}

/** Lee el tamaño de página; un valor no admitido vuelve al predeterminado. */
export function limiteDeUrl(parametros: URLSearchParams): LimitePagina {
  const valor = Number(parametros.get('limite'));
  return (LIMITES_PAGINA as readonly number[]).includes(valor)
    ? (valor as LimitePagina)
    : LIMITE_POR_PAGINA;
}

/** Filtros y tamaño de página en la URL, sin parámetros vacíos. */
export function parametrosDeUrl(filtros: FiltrosAuditoria, limite: LimitePagina): URLSearchParams {
  const parametros = new URLSearchParams();
  for (const clave of ['usuario', 'accion', 'recurso', 'desde', 'hasta'] as const) {
    const valor = filtros[clave];
    if (valor) parametros.set(clave, valor);
  }
  if (limite !== LIMITE_POR_PAGINA) parametros.set('limite', String(limite));
  return parametros;
}

/** Convierte los filtros visibles en parámetros de consulta para la API. */
export function filtrosConsulta(filtros: FiltrosAuditoria): FiltrosBitacora {
  return {
    ...(filtros.usuario ? { usuario: filtros.usuario } : {}),
    ...(filtros.accion ? { accion: filtros.accion } : {}),
    ...(filtros.recurso ? { recurso: filtros.recurso } : {}),
    ...(filtros.desde ? { desde: filtros.desde } : {}),
    ...(filtros.hasta ? { hasta: filtros.hasta } : {}),
  };
}
