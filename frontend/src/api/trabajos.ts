import { client } from './client';

/** Se perdió la respuesta y el servidor pudo encolar el trabajo. */
export class EncoladoInseguroError extends Error {
  constructor() {
    super('No se pudo confirmar si el servidor recibió la solicitud de inferencia.');
    this.name = 'EncoladoInseguroError';
  }
}

export type EstadoTrabajo = 'pendiente' | 'en_proceso' | 'completado' | 'error';

export interface Trabajo {
  id: string;
  tipo: string;
  estado: EstadoTrabajo;
  intentos: number;
  max_intentos: number;
  error_detalle?: string | null;
}

export async function encolarInferencia(imagenId: string): Promise<Trabajo> {
  try {
    const { data, error, response } = await client.POST('/trabajos', {
      body: { tipo: 'inferencia', payload: { imagen_id: imagenId } },
    });
    if (data) return data as unknown as Trabajo;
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
  return data as unknown as Trabajo;
}
