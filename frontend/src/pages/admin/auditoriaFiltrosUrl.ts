import type { FiltrosBitacora } from '../../api/auditoria';
import type { FiltrosAuditoria } from './AuditoriaFiltros';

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
