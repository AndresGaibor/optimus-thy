import { client } from './client';

export interface CasoDetalle {
  id: string;
  codigo: string;
  paciente_id: string;
  paciente_codigo: string;
  creado_en: string;
  tiene_ficha: boolean;
  documentos: number;
  imagenes: number;
  consentimientos: number;
}

/** Datos del caso; el backend responde sin esquema OpenAPI, de ahí el cast. */
export async function obtenerCaso(id: string): Promise<CasoDetalle> {
  const { data, error } = await client.GET('/casos/{id}', { params: { path: { id } } });
  if (error || !data) throw new Error('No se pudo cargar el caso.');
  return data as unknown as CasoDetalle;
}

/** Fallo de creación con resultado incierto, que requiere reconciliar el historial. */
export class ErrorCreacionCaso extends Error {
  constructor(
    message: string,
    readonly incierto: boolean,
  ) {
    super(message);
    this.name = 'ErrorCreacionCaso';
  }
}

/** Crea un caso vacío y devuelve el identificador asignado por el servidor. */
export async function crearCaso(
  pacienteId: string,
  claveIdempotencia: string = crypto.randomUUID(),
): Promise<{ id: string }> {
  const resultado = await client
    .POST('/pacientes/{id}/casos', {
      params: { path: { id: pacienteId } },
      body: { clave_idempotencia: claveIdempotencia },
    })
    .catch(() => {
      throw new ErrorCreacionCaso('No se pudo confirmar la creación del caso.', true);
    });

  const id =
    typeof resultado.data === 'object' && resultado.data !== null && 'id' in resultado.data
      ? resultado.data.id
      : undefined;
  if (typeof id === 'string' && id !== '') return { id };

  const status = resultado.response?.status;
  const incierto = status === undefined || status >= 500 || resultado.response?.ok === true;

  throw new ErrorCreacionCaso('No se pudo crear el caso.', incierto);
}
