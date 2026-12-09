import type { EtapaSubida, ProgresoServidor } from '../../api/modelos';

export type OperacionModelos = 'subida' | 'activacion' | null;

/** Resultado de activar: el error se queda dentro del diálogo. */
export interface ResultadoActivacion {
  ok: boolean;
  mensaje?: string;
  /** La consulta posterior no pudo confirmar el estado real. */
  estadoNoConfirmado?: boolean;
}

export interface ParametrosSubida {
  archivo: File;
  nombre: string;
  version: string;
  alProgreso?: (fraccion: number, bytes: number) => void;
  alEtapa?: (etapa: EtapaSubida) => void;
  alProgresoServidor?: (datos: ProgresoServidor) => void;
}
