import { client } from './client';
import type { components } from './schema';

export type ErrorPrediccion = components['schemas']['ErrorPrediccionOut'];
export type Errores = components['schemas']['ErroresOut'];
export type AgregadosErrores = components['schemas']['AgregadosErroresOut'];
export type TipoError = 'todos' | 'falso_positivo' | 'falso_negativo';

export interface FiltrosErrores {
  tipo: TipoError;
  desde?: string;
  hasta?: string;
  modelo?: string;
}

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

const ERROR_LISTA = 'No se pudieron cargar los errores. Reintenta la operación.';
const ERROR_AGREGADOS = 'No se pudieron calcular las distribuciones. Reintenta la operación.';

function parametrosFiltros(filtros: FiltrosErrores) {
  return {
    tipo: filtros.tipo,
    ...(filtros.desde ? { desde: filtros.desde } : {}),
    ...(filtros.hasta ? { hasta: filtros.hasta } : {}),
    ...(filtros.modelo ? { modelo: filtros.modelo } : {}),
  };
}

/** Falsos positivos y negativos según la corrección médica (RF-INV-07). */
export async function listarErrores(
  filtros: FiltrosErrores,
  limite: number,
  desplazamiento: number,
): Promise<Resultado<Errores>> {
  try {
    const { data, error } = await client.GET('/investigacion/errores', {
      params: {
        query: {
          ...parametrosFiltros(filtros),
          limite,
          desplazamiento,
        },
      },
    });
    if (error || !data) return { ok: false, error: ERROR_LISTA };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_LISTA };
  }
}

/** Distribuciones completas por modelo y mes; el servidor no trunca a la página. */
export async function obtenerAgregadosErrores(
  filtros: FiltrosErrores,
): Promise<Resultado<AgregadosErrores>> {
  try {
    const { data, error } = await client.GET('/investigacion/errores/agregados', {
      params: { query: parametrosFiltros(filtros) },
    });
    if (error || !data) return { ok: false, error: ERROR_AGREGADOS };
    return { ok: true, data };
  } catch {
    return { ok: false, error: ERROR_AGREGADOS };
  }
}
