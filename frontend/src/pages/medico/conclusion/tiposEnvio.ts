import type { MutableRefObject } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type {
  CategoriaConclusion,
  Errores,
  InferenciaResumen,
  Paso,
  ResultadoCorreccion,
} from './compartidos';

export interface ParametrosEnvio {
  inferencia: InferenciaResumen;
  autorIdEsperado: string | null;
  categoria: CategoriaConclusion | '';
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
  incierto: boolean;
  puedeRegistrar: boolean;
  reintentoUsado: boolean;
  reintentoDisponible: boolean;
  setReintentoDisponible: (disponible: boolean) => void;
  generacion: MutableRefObject<number>;
  enviandoRef: MutableRefObject<boolean>;
  cargarDecision: () => Promise<void>;
  onRegistrada?: ((decision: DecisionRegistrada) => void) | undefined;
  onAbiertaChange: (abierta: boolean) => void;
  onIncierto?: ((casoId: string, inferenciaId: string, incierto: boolean) => void) | undefined;
  onReintentoIncierto?: (() => void) | undefined;
  setErrorAcceso: (status: 401 | 403 | 404 | null) => void;
  setErrorCodigo: (codigo: string | null) => void;
  setPaso: (paso: Paso) => void;
  setDecision: (decision: DecisionRegistrada | null) => void;
  setIncierto: (incierto: boolean) => void;
  errorEnvio: boolean;
  setErrorEnvio: (error: boolean) => void;
  setErrores: (errores: Errores) => void;
  setConflictoConcurrente: (conflicto: boolean) => void;
}
