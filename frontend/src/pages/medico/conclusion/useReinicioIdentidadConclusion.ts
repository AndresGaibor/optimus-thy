import {
  useEffect,
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { CategoriaConclusion, Errores, Paso } from './compartidos';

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
  setNota: Dispatch<SetStateAction<string>>;
  setErrores: Dispatch<SetStateAction<Errores>>;
  setErrorEnvio: Dispatch<SetStateAction<boolean>>;
  setErrorConsulta: Dispatch<SetStateAction<boolean>>;
  setErrorAcceso: Dispatch<SetStateAction<401 | 403 | 404 | null>>;
  setReintentoDisponible: Dispatch<SetStateAction<boolean>>;
  setIncierto: Dispatch<SetStateAction<boolean>>;
}

/** Reinicia el estado del diálogo solo cuando cambia la inferencia o la decisión inicial. */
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
  setNota,
  setErrores,
  setErrorEnvio,
  setErrorConsulta,
  setErrorAcceso,
  setReintentoDisponible,
  setIncierto,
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
    setNota('');
    setErrores({});
    setErrorEnvio(false);
    setErrorConsulta(false);
    setErrorAcceso(null);
    setReintentoDisponible(false);
    setIncierto(inciertoInicial);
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
    setNota,
    setErrores,
    setErrorEnvio,
    setErrorConsulta,
    setErrorAcceso,
    setReintentoDisponible,
    setIncierto,
  ]);
}
