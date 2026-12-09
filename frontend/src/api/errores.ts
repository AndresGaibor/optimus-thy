import { client } from './client';
import type { components } from './schema';

export type ErrorPrediccion = components['schemas']['ErrorPrediccionOut'];
export type Errores = components['schemas']['ErroresOut'];
export type TipoError = 'todos' | 'falso_positivo' | 'falso_negativo';

export interface FiltrosErrores {
  tipo: TipoError;
  desde?: string;
  hasta?: string;
  modelo?: string;
}

export type Resultado<T> = { ok: true; data: T } | { ok: false; error: string };

const ERROR_LISTA = 'No se pudieron cargar los errores. Reintenta la operación.';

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
          tipo: filtros.tipo,
          ...(filtros.desde ? { desde: filtros.desde } : {}),
          ...(filtros.hasta ? { hasta: filtros.hasta } : {}),
          ...(filtros.modelo ? { modelo: filtros.modelo } : {}),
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
