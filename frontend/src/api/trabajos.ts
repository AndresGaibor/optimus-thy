import { client } from './client';

/** Se perdió la respuesta y el servidor pudo encolar el trabajo. */
export class EncoladoInseguroError extends Error {
  constructor() {
    super('No se pudo confirmar si el servidor recibió la solicitud de inferencia.');
    this.name = 'EncoladoInseguroError';
  }
}

export type EstadoTrabajo = 'pendiente' | 'en_proceso' | 'completado' | 'error';

/** Clave aleatoria por intento de encolado; permite reconciliar sin duplicar. */
export function nuevaClaveIdempotencia(): string {
  return crypto.randomUUID();
}

export interface Trabajo {
  id: string;
  tipo: string;
  estado: EstadoTrabajo;
  intentos: number;
  max_intentos: number;
  error_detalle?: string | null;
  inferencia_id?: string | null;
}

/** La API nombra «en_cola» al trabajo que espera; la interfaz lo trata como «pendiente». */
export function normalizarTrabajo(datos: unknown): Trabajo {
  const trabajo = datos as Omit<Trabajo, 'estado'> & { estado: EstadoTrabajo | 'en_cola' };
  return { ...trabajo, estado: trabajo.estado === 'en_cola' ? 'pendiente' : trabajo.estado };
}

export async function encolarInferencia(
  imagenId: string,
  claveIdempotencia?: string,
): Promise<Trabajo> {
  try {
    const { data, error, response } = await client.POST('/trabajos', {
      body: {
        tipo: 'inferencia',
        payload: { imagen_id: imagenId },
        ...(claveIdempotencia ? { clave_idempotencia: claveIdempotencia } : {}),
      },
    });
    if (data) return normalizarTrabajo(data);
    if (response)
      throw new Error(
        error ? 'No se pudo encolar la inferencia.' : 'No se pudo encolar la inferencia.',
      );
    throw new EncoladoInseguroError();
  } catch (error) {
    if (error instanceof EncoladoInseguroError) throw error;
    if (error instanceof Error && error.message === 'No se pudo encolar la inferencia.')
      throw error;
    throw new EncoladoInseguroError();
  }
}

export async function consultarTrabajo(id: string): Promise<Trabajo> {
  const { data, error } = await client.GET('/trabajos/{id}', { params: { path: { id } } });
  if (error || !data) throw new Error('No se pudo consultar el trabajo.');
  return normalizarTrabajo(data);
}
