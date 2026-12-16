import type { CambiosFicha, EstadoFicha, Ficha } from '../../api/fichas';

export interface ResultadoOperacionFicha {
  ok: boolean;
  mensaje: string;
  estado?: EstadoFicha;
  conflicto?: boolean;
}

export interface ResultadoAccionFicha {
  ok: boolean;
  conflicto?: boolean;
  estado?: EstadoFicha;
}

const CAMPOS_DECIMALES = new Set(['tsh', 't3', 't4', 'tamano_nodulo_mm']);

/** Detecta el conflicto de versión de cierre/reapertura sin depender de la clase de error. */
export function mensajeConflictoVersion(estadoConfirmado: EstadoFicha | null | undefined): string {
  return estadoConfirmado
    ? 'Conflicto de versión: se recargó el estado actual. Revisa tus cambios antes de volver a guardar.'
    : 'Conflicto de versión: no pudimos actualizar el estado actual. Tus cambios se conservan.';
}

export function esConflictoVersion(fallo: unknown): boolean {
  const detalle =
    fallo && typeof fallo === 'object' ? (fallo as { status?: unknown; codigo?: unknown }) : null;
  return detalle?.status === 409 && detalle.codigo === 'version_conflict';
}

function escalarEquivalente(campo: string, actual: unknown, esperado: unknown): boolean {
  const actualVacio = actual === null || actual === undefined || actual === '';
  const esperadoVacio = esperado === null || esperado === undefined || esperado === '';
  if (esperadoVacio) return actualVacio;
  if (actualVacio) return false;
  if (typeof esperado === 'boolean' || typeof actual === 'boolean') {
    return actual === esperado;
  }
  if (CAMPOS_DECIMALES.has(campo)) {
    const a = Number(actual);
    const e = Number(esperado);
    return Number.isFinite(a) && Number.isFinite(e) && a === e;
  }
  return String(actual).trim() === String(esperado).trim();
}

/** Compara un PATCH incierto contra el estado confirmado por el servidor. */
export function cambiosConfirmados(ficha: Ficha | null, cambios: CambiosFicha): boolean {
  if (ficha === null) return false;
  for (const [campo, esperado] of Object.entries(cambios)) {
    const actual: unknown = Reflect.get(ficha, campo);
    if (Array.isArray(esperado)) {
      if (!Array.isArray(actual) || actual.length !== esperado.length) return false;
      const normalizados = new Set(esperado.map((valor) => String(valor)));
      if (actual.some((valor) => !normalizados.has(String(valor)))) return false;
    } else if (!escalarEquivalente(campo, actual, esperado)) {
      return false;
    }
  }
  return true;
}
