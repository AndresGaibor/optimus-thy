import { useCallback, useEffect, useRef } from 'react';
import type { DecisionRegistrada } from '../../../api/decisiones';
import type { InferenciaResumen } from './compartidos';
import { ejecutarConsultaDecision } from './consultaDecision';
import { useEstadoBaseConclusion } from './useEstadoBaseConclusion';
import { useReinicioIdentidadConclusion } from './useReinicioIdentidadConclusion';

interface ParametrosEstadoConclusion {
  abierta: boolean;
  inferencia: InferenciaResumen;
  decisionInicial: DecisionRegistrada | null | undefined;
  inciertoInicial: boolean;
  reintentoUsadoInicial: boolean;
  onRegistrada?: ((decision: DecisionRegistrada) => void) | undefined;
  onIncierto?: ((casoId: string, inferenciaId: string, incierto: boolean) => void) | undefined;
}

/** Estado, consulta y reinicio por identidad de la conclusión médica. */
export function useEstadoConclusion({
  abierta,
  inferencia,
  decisionInicial,
  inciertoInicial,
  reintentoUsadoInicial,
  onRegistrada,
  onIncierto,
}: ParametrosEstadoConclusion) {
  const base = useEstadoBaseConclusion({ decisionInicial, inciertoInicial });
  const {
    conocida,
    pasoInicial,
    paso,
    setPaso,
    decision,
    setDecision,
    errorConsulta,
    errorEnvio,
    setErrorConsulta,
    errorAcceso,
    setErrorAcceso,
    errorCodigo,
    setErrorCodigo,
    conflictoConcurrente,
    reintentoDisponible,
    setReintentoDisponible,
    incierto,
    setIncierto,
    avisoCierre,
  } = base;
  const generacion = useRef(0);
  const consultaHecha = useRef(false);
  const inciertoInicialRef = useRef(inciertoInicial);
  const callbacksRef = useRef({ onRegistrada, onIncierto });
  inciertoInicialRef.current = inciertoInicial;
  callbacksRef.current = { onRegistrada, onIncierto };
  const notificarIncierto = useCallback(
    (casoId: string, inferenciaId: string, inciertoActual: boolean) => {
      inciertoInicialRef.current = inciertoActual;
      onIncierto?.(casoId, inferenciaId, inciertoActual);
    },
    [onIncierto],
  );

  const opcionesConsultaRef = useRef({
    setErrorConsulta,
    setErrorAcceso,
    setErrorCodigo,
    setPaso,
    setDecision,
    setReintentoDisponible,
    setIncierto,
  });
  opcionesConsultaRef.current = {
    setErrorConsulta,
    setErrorAcceso,
    setErrorCodigo,
    setPaso,
    setDecision,
    setReintentoDisponible,
    setIncierto,
  };
  const cargarDecision = useCallback(
    () =>
      ejecutarConsultaDecision({
        ...opcionesConsultaRef.current,
        inferencia,
        generacion,
        inciertoInicialRef,
        reintentoUsadoInicial,
        notificarIncierto,
        onRegistrada: callbacksRef.current.onRegistrada,
      }),
    [inferencia, notificarIncierto, reintentoUsadoInicial],
  );

  useReinicioIdentidadConclusion({
    ...base,
    inferenciaId: inferencia.id,
    decisionInicial,
    inciertoInicial,
    pasoInicial,
    consultaHecha,
    generacion,
  });

  useEffect(() => {
    if (!abierta) {
      consultaHecha.current = false;
      return;
    }
    if (consultaHecha.current) return;
    consultaHecha.current = true;
    if (!inciertoInicial && (decision || conocida)) return;
    void cargarDecision();
  }, [abierta, conocida, inciertoInicial, decision, cargarDecision]);

  useEffect(
    () => () => {
      generacion.current += 1;
    },
    [],
  );

  return {
    ...base,
    paso,
    decision,
    errorConsulta,
    errorEnvio,
    errorAcceso,
    errorCodigo,
    conflictoConcurrente,
    reintentoDisponible,
    incierto,
    avisoCierre,
    generacion,
    cargarDecision,
    notificarIncierto,
  };
}
