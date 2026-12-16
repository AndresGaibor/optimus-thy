import { client } from './client';
import type { components } from './schema';

export type EntradaDecision = components['schemas']['DecisionIn'];
export type CategoriaDecision = EntradaDecision['decision'];
export type ResultadoCorreccion = NonNullable<EntradaDecision['resultado_corregido']>;

/** Decisión registrada; usa el contrato OpenAPI generado. */
export type DecisionRegistrada = components['schemas']['DecisionOut'];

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

/** El caso no tiene consentimiento vigente para registrar una nueva conclusión. */
export class DecisionSinConsentimientoError extends Error {
  constructor() {
    super('El caso no tiene un consentimiento vigente de atención de salud.');
    this.name = 'DecisionSinConsentimientoError';
  }
}

/** Error explícito de validación 422; conserva el borrador para corregir el campo. */
export class DecisionValidacionError extends Error {
  constructor(readonly codigo: string | undefined) {
    super('Los datos de la conclusión no son válidos.');
    this.name = 'DecisionValidacionError';
  }
}

/** Error explícito del servidor al registrar; conserva el borrador para reintentar. */
export class DecisionRegistroError extends Error {
  constructor(readonly codigo?: string) {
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
  return data;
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
    const errorApi = error as ErrorApi | undefined;
    const codigo = errorApi?.error?.code;
    if (response.status === 409 && codigo === 'decision_existente') {
      throw new DecisionExistenteError();
    }
    if (response.status === 409 && codigo === 'sin_consentimiento') {
      throw new DecisionSinConsentimientoError();
    }
    if (response.status === 401 || response.status === 403 || response.status === 404) {
      throw new DecisionAccesoError(response.status);
    }
    if (response.status === 422) {
      throw new DecisionValidacionError(codigo);
    }
    if (data) return data;
    if (response && response.status < 500) throw new DecisionRegistroError(codigo);
    throw new DecisionRegistroInciertoError();
  } catch (error) {
    if (
      error instanceof DecisionExistenteError ||
      error instanceof DecisionSinConsentimientoError ||
      error instanceof DecisionValidacionError ||
      error instanceof DecisionRegistroError ||
      error instanceof DecisionRegistroInciertoError ||
      error instanceof DecisionAccesoError
    ) {
      throw error;
    }
    throw new DecisionRegistroInciertoError();
  }
}
