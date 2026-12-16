import {
  useEffect,
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { CategoriaConclusion, Errores, Paso, ResultadoCorreccion } from './compartidos';

interface Parametros {
  inferenciaId: string;
  decisionInicial: DecisionRegistrada | null | undefined;
  inciertoInicial: boolean;
  pasoInicial: Paso;
  consultaHecha: MutableRefObject<boolean>;
  generacion: MutableRefObject<number>;
  setDecision: Dispatch<SetStateAction<DecisionRegistrada | null>>;
  setPaso: Dispatch<SetStateAction<Paso>>;
  setCategoria: Dispatch<SetStateAction<CategoriaConclusion | ''>>;
  setResultadoCorregido: Dispatch<SetStateAction<ResultadoCorreccion | ''>>;
  setNota: Dispatch<SetStateAction<string>>;
  setErrores: Dispatch<SetStateAction<Errores>>;
  setErrorEnvio: Dispatch<SetStateAction<boolean>>;
  setErrorCodigo: Dispatch<SetStateAction<string | null>>;
  setErrorConsulta: Dispatch<SetStateAction<boolean>>;
  setErrorAcceso: Dispatch<SetStateAction<401 | 403 | 404 | null>>;
  setReintentoDisponible: Dispatch<SetStateAction<boolean>>;
  setIncierto: Dispatch<SetStateAction<boolean>>;
  setConflictoConcurrente: Dispatch<SetStateAction<boolean>>;
  setAvisoCierre: Dispatch<SetStateAction<boolean>>;
}

/** Reinicia todo el estado del diálogo cuando cambia la inferencia o la decisión inicial. */
export function useReinicioIdentidadConclusion({
  inferenciaId,
  decisionInicial,
  inciertoInicial,
  pasoInicial,
  consultaHecha,
  generacion,
  setDecision,
  setPaso,
  setCategoria,
  setResultadoCorregido,
  setNota,
  setErrores,
  setErrorEnvio,
  setErrorCodigo,
  setErrorConsulta,
  setErrorAcceso,
  setReintentoDisponible,
  setIncierto,
  setConflictoConcurrente,
  setAvisoCierre,
}: Parametros): void {
  const identidadRef = useRef({ inferenciaId, decisionInicial });
  useEffect(() => {
    const anterior = identidadRef.current;
    if (anterior.inferenciaId === inferenciaId && anterior.decisionInicial === decisionInicial) {
      return;
    }
    identidadRef.current = { inferenciaId, decisionInicial };
    consultaHecha.current = false;
    setDecision(inciertoInicial ? null : (decisionInicial ?? null));
    setPaso(pasoInicial);
    setCategoria('');
    setResultadoCorregido('');
    setNota('');
    setErrores({});
    setErrorEnvio(false);
    setErrorCodigo(null);
    setErrorConsulta(false);
    setErrorAcceso(null);
    setReintentoDisponible(false);
    setIncierto(inciertoInicial);
    setConflictoConcurrente(false);
    setAvisoCierre(false);
    generacion.current += 1;
  }, [
    inferenciaId,
    decisionInicial,
    inciertoInicial,
    pasoInicial,
    consultaHecha,
    generacion,
    setDecision,
    setPaso,
    setCategoria,
    setResultadoCorregido,
    setNota,
    setErrores,
    setErrorEnvio,
    setErrorCodigo,
    setErrorConsulta,
    setErrorAcceso,
    setReintentoDisponible,
    setIncierto,
    setConflictoConcurrente,
    setAvisoCierre,
  ]);
}
