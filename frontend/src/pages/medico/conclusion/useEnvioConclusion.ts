import { useRef, useState } from 'react';
import { registrarDecision, type DecisionRegistrada } from '../../../api/decisiones';
import { construirEntrada, manejarErrorEnvio } from './manejoErrorEnvio';
import type { ParametrosEnvio } from './tiposEnvio';
import { validarConclusion } from './validacion';

/** Envío validado de conclusión y reconciliación cuando la respuesta es incierta. */
export function useEnvioConclusion({
  inferencia,
  autorIdEsperado,
  categoria,
  resultadoCorregido,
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
  errorEnvio,
  setErrorEnvio,
  setErrorAcceso,
  setErrorCodigo,
  setPaso,
  setDecision,
  setIncierto,
  setErrores,
  setConflictoConcurrente,
}: ParametrosEnvio) {
  const [enviando, setEnviando] = useState(false);
  const reintentoUsadoRef = useRef(reintentoUsado);
  reintentoUsadoRef.current = reintentoUsado;

  function resolverIncierto() {
    setIncierto(true);
    setReintentoDisponible(!reintentoUsadoRef.current);
    setPaso('confirmacion');
    onIncierto?.(inferencia.caso_id, inferencia.id, true);
  }

  function confirmarRegistro(registrada: DecisionRegistrada) {
    setDecision(registrada);
    setPaso('lectura');
    setIncierto(false);
    setErrorEnvio(false);
    setErrorCodigo(null);
    setErrorAcceso(null);
    onIncierto?.(inferencia.caso_id, inferencia.id, false);
    onRegistrada?.(registrada);
  }

  async function enviar() {
    if (!puedeRegistrar || !categoria || enviandoRef.current || (incierto && !reintentoDisponible))
      return;
    const pendientes = validarConclusion(categoria, nota, resultadoCorregido, inferencia.resultado);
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
    setErrorCodigo(null);
    setErrorAcceso(null);
    const solicitud = generacion.current;
    try {
      const entrada = construirEntrada(categoria, resultadoCorregido, nota);
      const registrada = await registrarDecision(inferencia.caso_id, inferencia.id, entrada);
      if (solicitud !== generacion.current) return;
      confirmarRegistro(registrada);
      setEnviando(false);
      enviandoRef.current = false;
      onAbiertaChange(false);
    } catch (error) {
      if (solicitud !== generacion.current) return;
      setEnviando(false);
      enviandoRef.current = false;
      await manejarErrorEnvio({
        error,
        inferencia,
        autorIdEsperado,
        categoria,
        resultadoCorregido,
        nota,
        solicitud,
        generacion,
        cargarDecision,
        confirmarRegistro,
        resolverIncierto,
        onIncierto,
        onRegistrada,
        setErrorAcceso,
        setErrorCodigo,
        setErrorEnvio,
        setErrores,
        setPaso,
        setDecision,
        setIncierto,
        setConflictoConcurrente,
      });
    }
  }

  return { enviando, errorEnvio, setErrorEnvio, enviar };
}
