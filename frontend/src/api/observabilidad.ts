import { client } from './client';
import type { components } from './schema';

export type ErrorAppGrupo = components['schemas']['ErrorGrupoOut'];
export type ErrorAppLista = components['schemas']['ErrorListaOut'];
export type ErrorAppDetalle = components['schemas']['ErrorDetalleOut'];
export type ErrorAppOcurrencia = components['schemas']['ErrorOcurrenciaOut'];
export type ErrorAppResolucion = components['schemas']['ResolucionOut'];

export type OrigenError = 'frontend' | 'backend';
export type EstadoError = '' | 'pendiente' | 'resuelto';

export interface FiltrosErroresApp {
  origen: '' | OrigenError;
  estado: EstadoError;
}

export const FILTROS_ERRORES_VACIOS: FiltrosErroresApp = { origen: '', estado: '' };

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

const ERROR_LISTA = 'No se pudieron cargar los errores. Reintenta la operación.';
const ERROR_DETALLE = 'No se pudo cargar el detalle del error. Reintenta la operación.';
const ERROR_RESOLVER = 'No se pudo marcar el error como resuelto. Reintenta la operación.';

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
    } = { limite, desplazamiento };
    if (filtros.origen) query.origen = filtros.origen;
    if (filtros.estado === 'pendiente') query.resuelto = false;
    if (filtros.estado === 'resuelto') query.resuelto = true;
    const { data, error } = await client.GET('/observabilidad/errores', {
      params: { query },
    });
    if (error || !data) return { ok: false, error: ERROR_LISTA };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_LISTA };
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
