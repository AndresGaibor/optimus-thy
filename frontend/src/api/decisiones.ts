import { client } from './client';
import type { components } from './schema';

export type EntradaDecision = components['schemas']['DecisionIn'];
export type CategoriaDecision = EntradaDecision['decision'];

/** Decisión registrada; el autor solo expone identificador y rol. */
export interface DecisionRegistrada {
  decision: CategoriaDecision;
  observaciones: string | null;
  creado_en: string;
  autor: { id: string; rol: string | null };
}

interface ErrorApi {
  error?: { code?: string; message?: string };
}

/** La inferencia ya tenía una decisión: no se reenvía ni se sobrescribe. */
export class DecisionExistenteError extends Error {
  constructor() {
    super('La inferencia ya tiene una decisión registrada.');
    this.name = 'DecisionExistenteError';
  }
}

/** Error explícito del servidor al registrar; conserva el borrador para reintentar. */
export class DecisionRegistroError extends Error {
  constructor() {
    super('No se pudo registrar la conclusión.');
    this.name = 'DecisionRegistroError';
  }
}

/** Se perdió la respuesta: el servidor pudo haber registrado la decisión. */
export class DecisionRegistroInciertoError extends Error {
  constructor() {
    super('No se pudo confirmar si la conclusión se registró.');
    this.name = 'DecisionRegistroInciertoError';
  }
}
/** Error de autorización o de contexto; no incluye detalles de la respuesta del servidor. */
export class DecisionAccesoError extends Error {
  constructor(readonly status: 401 | 403 | 404) {
    super('No se pudo acceder a la conclusión.');
    this.name = 'DecisionAccesoError';
  }
}

/** Decisión ya registrada, o `null` si la inferencia todavía no tiene una. */
export async function consultarDecision(
  casoId: string,
  inferenciaId: string,
): Promise<DecisionRegistrada | null> {
  const { data, error, response } = await client.GET(
    '/casos/{caso_id}/inferencias/{inferencia_id}/decision',
    { params: { path: { caso_id: casoId, inferencia_id: inferenciaId } } },
  );
  const codigo = (error as ErrorApi | undefined)?.error?.code;
  if (response.status === 404 && codigo === 'decision_no_encontrada') {
    return null;
  }
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    throw new DecisionAccesoError(response.status);
  }
  if (error || !data) throw new Error('No se pudo consultar la decisión registrada.');
  return data as DecisionRegistrada;
}

/** Registra la conclusión; un segundo envío se informa con `DecisionExistenteError`. */
export async function registrarDecision(
  casoId: string,
  inferenciaId: string,
  entrada: EntradaDecision,
): Promise<DecisionRegistrada> {
  try {
    const { data, error, response } = await client.POST(
      '/casos/{caso_id}/inferencias/{inferencia_id}/decision',
      {
        params: { path: { caso_id: casoId, inferencia_id: inferenciaId } },
        body: entrada,
      },
    );
    const codigo = (error as ErrorApi | undefined)?.error?.code;
    if (response.status === 409 && codigo === 'decision_existente') {
      throw new DecisionExistenteError();
    }
    if (response.status === 401 || response.status === 403 || response.status === 404) {
      throw new DecisionAccesoError(response.status);
    }
    if (data) return data as DecisionRegistrada;
    if (response && response.status < 500) throw new DecisionRegistroError();
    throw new DecisionRegistroInciertoError();
  } catch (error) {
    if (
      error instanceof DecisionExistenteError ||
      error instanceof DecisionRegistroError ||
      error instanceof DecisionRegistroInciertoError ||
      error instanceof DecisionAccesoError
    ) {
      throw error;
    }
    throw new DecisionRegistroInciertoError();
  }
}
