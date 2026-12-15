import type { EstadoTrabajo, Trabajo } from '../../api/trabajos';

export interface OpcionesSeguimiento {
  casoId: string;
  alCompletar: (casoId: string) => void | Promise<void>;
  alFallar: (mensaje: string) => void;
}

export interface TrabajoSeguido {
  id: string;
  imagenId: string;
  inferenciaId: string | null;
}

export type EstadoSeguimiento = EstadoTrabajo | 'sin_confirmar' | null;

export interface Seguimiento {
  analizando: string | null;
  estadoTrabajo: EstadoSeguimiento;
  trabajoImagenId: string | null;
  trabajoInferenciaId: string | null;
  errorTrabajo: string | null;
  errorConsulta: string | null;
  iniciar: (trabajo: Trabajo, imagenId: string) => void;
  reintentarConsulta: () => void;
  detener: () => void;
}

/** Indica si el estado todavía bloquea el inicio de otra inferencia. */
export function seguimientoActivo(estado: EstadoSeguimiento): boolean {
  return estado === 'pendiente' || estado === 'en_proceso' || estado === 'sin_confirmar';
}

/** Mensaje legible de un trabajo confirmado como fallido. */
export function mensajeTrabajo(errorDetalle?: string | null): string {
  return errorDetalle === 'imagen_no_parece_ecografia'
    ? 'La imagen no parece una ecografía tiroidea. Selecciona una ecografía.'
    : 'La inferencia falló. Revisa el estado del servicio de IA e inténtalo de nuevo.';
}

/** Mensaje común cuando la inferencia terminó pero los resultados no se pudieron cargar. */
export const ERROR_CARGA_RESULTADOS =
  'La inferencia terminó, pero no se pudieron cargar sus resultados. Reintenta la carga.';
