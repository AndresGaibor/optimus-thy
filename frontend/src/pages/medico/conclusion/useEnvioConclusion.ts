import { useRef, useState } from 'react';
import {
  consultarDecision,
  DecisionAccesoError,
  DecisionExistenteError,
  DecisionRegistroInciertoError,
  registrarDecision,
} from '../../../api/decisiones';
import type { ParametrosEnvio } from './tiposEnvio';
import { validarConclusion } from './validacion';

/** Envío validado de conclusión y reconciliación cuando la respuesta es incierta. */
export function useEnvioConclusion({
  inferencia,
  categoria,
  nota,
  incierto,
  puedeRegistrar,
  reintentoUsado,
  reintentoDisponible,
  setReintentoDisponible,
  generacion,
  enviandoRef,
  cargarDecision,
  onRegistrada,
  onAbiertaChange,
  onIncierto,
  onReintentoIncierto,
  setErrorAcceso,
  setPaso,
  setDecision,
  setIncierto,
  setErrores,
}: ParametrosEnvio) {
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState(false);
  const reintentoUsadoRef = useRef(reintentoUsado);
  reintentoUsadoRef.current = reintentoUsado;

  function resolverIncierto() {
    setIncierto(true);
    setReintentoDisponible(!reintentoUsadoRef.current);
    setPaso('confirmacion');
    onIncierto?.(inferencia.caso_id, inferencia.id, true);
  }

  async function enviar() {
    if (!puedeRegistrar || !categoria || enviandoRef.current || (incierto && !reintentoDisponible))
      return;
    const pendientes = validarConclusion(categoria, nota);
    if (Object.keys(pendientes).length > 0) {
      setErrores(pendientes);
      setPaso('formulario');
      return;
    }
    if (incierto) {
      setReintentoDisponible(false);
      reintentoUsadoRef.current = true;
      onReintentoIncierto?.();
      setIncierto(false);
    }
    enviandoRef.current = true;
    setEnviando(true);
    setErrorEnvio(false);
    setErrorAcceso(null);
    const solicitud = generacion.current;
    try {
      const registrada = await registrarDecision(inferencia.caso_id, inferencia.id, {
        decision: categoria,
        observaciones: nota.trim(),
      });
      if (solicitud !== generacion.current) return;
      setDecision(registrada);
      setPaso('lectura');
      setIncierto(false);
      onIncierto?.(inferencia.caso_id, inferencia.id, false);
      setEnviando(false);
      enviandoRef.current = false;
      onRegistrada?.(registrada);
      onAbiertaChange(false);
    } catch (error) {
      if (solicitud !== generacion.current) return;
      setEnviando(false);
      enviandoRef.current = false;
      if (error instanceof DecisionExistenteError) {
        setIncierto(true);
        onIncierto?.(inferencia.caso_id, inferencia.id, true);
        await cargarDecision();
        return;
      }
      if (error instanceof DecisionAccesoError) {
        setErrorAcceso(error.status);
        setPaso('confirmacion');
        return;
      }
      if (!(error instanceof DecisionRegistroInciertoError)) {
        setErrorEnvio(true);
        setIncierto(false);
        onIncierto?.(inferencia.caso_id, inferencia.id, false);
        setPaso('confirmacion');
        return;
      }
      try {
        const encontrada = await consultarDecision(inferencia.caso_id, inferencia.id);
        if (solicitud !== generacion.current) return;
        if (!encontrada) {
          resolverIncierto();
          return;
        }
        setDecision(encontrada);
        setPaso('lectura');
        setIncierto(false);
        onIncierto?.(inferencia.caso_id, inferencia.id, false);
        onRegistrada?.(encontrada);
      } catch (errorConsulta) {
        if (solicitud !== generacion.current) return;
        if (errorConsulta instanceof DecisionAccesoError) {
          setErrorAcceso(errorConsulta.status);
          setPaso('confirmacion');
          setIncierto(true);
          onIncierto?.(inferencia.caso_id, inferencia.id, true);
          return;
        }
        resolverIncierto();
      }
    }
  }

  return { enviando, errorEnvio, setErrorEnvio, enviar };
}
