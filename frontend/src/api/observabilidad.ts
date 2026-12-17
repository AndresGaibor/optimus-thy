import { client } from './client';
import type { components } from './schema';

export type ErrorAppGrupo = components['schemas']['ErrorGrupoOut'];
export type ErrorAppLista = components['schemas']['ErrorListaOut'];
export type ErrorAppDetalle = components['schemas']['ErrorDetalleOut'];
export type ErrorAppOcurrencia = components['schemas']['ErrorOcurrenciaOut'];
export type ErrorAppResolucion = components['schemas']['ResolucionOut'];
export type ErrorAppEstadisticas = components['schemas']['ErrorEstadisticasOut'];

export type OrigenError = 'frontend' | 'backend';
export type EstadoError = '' | 'pendiente' | 'resuelto';
export type SeveridadError = '' | 'error' | 'warning';
export type ComponenteError = '' | 'api' | 'http' | 'worker' | 'ui' | 'recursos';

export interface FiltrosErroresApp {
  origen: '' | OrigenError;
  estado: EstadoError;
  severidad: SeveridadError;
  componente: ComponenteError;
  q: string;
}

export const FILTROS_ERRORES_VACIOS: FiltrosErroresApp = {
  origen: '',
  estado: '',
  severidad: '',
  componente: '',
  q: '',
};

/** Indica si hay algún filtro activo distinto del estado inicial. */
export function hayFiltrosActivos(filtros: FiltrosErroresApp): boolean {
  return (
    filtros.origen !== '' ||
    filtros.estado !== '' ||
    filtros.severidad !== '' ||
    filtros.componente !== '' ||
    filtros.q.trim() !== ''
  );
}

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

const ERROR_LISTA = 'No se pudieron cargar los errores. Reintenta la operación.';
const ERROR_DETALLE = 'No se pudo cargar el detalle del error. Reintenta la operación.';
const ERROR_RESOLVER = 'No se pudo marcar el error como resuelto. Reintenta la operación.';
const ERROR_ESTADISTICAS = 'No se pudieron cargar las estadísticas de errores.';

export async function listarErroresApp(
  filtros: FiltrosErroresApp,
  limite = 25,
  desplazamiento = 0,
): Promise<Resultado<ErrorAppLista>> {
  try {
    const query: {
      limite: number;
      desplazamiento: number;
      origen?: OrigenError;
      resuelto?: boolean;
      severidad?: 'error' | 'warning';
      componente?: string;
      q?: string;
    } = { limite, desplazamiento };
    if (filtros.origen) query.origen = filtros.origen;
    if (filtros.estado === 'pendiente') query.resuelto = false;
    if (filtros.estado === 'resuelto') query.resuelto = true;
    if (filtros.severidad) query.severidad = filtros.severidad;
    if (filtros.componente) query.componente = filtros.componente;
    const busqueda = filtros.q.trim();
    if (busqueda) query.q = busqueda;
    const { data, error } = await client.GET('/observabilidad/errores', {
      params: { query },
    });
    if (error || !data) return { ok: false, error: ERROR_LISTA };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_LISTA };
  }
}

export async function obtenerEstadisticasErroresApp(): Promise<Resultado<ErrorAppEstadisticas>> {
  try {
    const { data, error } = await client.GET('/observabilidad/errores/estadisticas');
    if (error || !data) return { ok: false, error: ERROR_ESTADISTICAS };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_ESTADISTICAS };
  }
}

export async function obtenerErrorApp(huella: string): Promise<Resultado<ErrorAppDetalle>> {
  try {
    const { data, error } = await client.GET('/observabilidad/errores/{huella}', {
      params: { path: { huella } },
    });
    if (error || !data) return { ok: false, error: ERROR_DETALLE };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_DETALLE };
  }
}

export async function resolverErrorApp(huella: string): Promise<Resultado<ErrorAppResolucion>> {
  try {
    const { data, error } = await client.POST('/observabilidad/errores/{huella}/resolver', {
      params: { path: { huella } },
    });
    if (error || !data) return { ok: false, error: ERROR_RESOLVER };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_RESOLVER };
  }
}
