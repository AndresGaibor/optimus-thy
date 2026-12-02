import { useState, type MutableRefObject } from 'react';
import {
  consultarDecision,
  DecisionExistenteError,
  DecisionRegistroInciertoError,
  registrarDecision,
  type DecisionRegistrada,
} from '../../../api/decisiones';
import type { CategoriaConclusion, Errores, InferenciaResumen, Paso } from './compartidos';
import { validarConclusion } from './validacion';

interface ParametrosEnvio {
  inferencia: InferenciaResumen;
  categoria: CategoriaConclusion | '';
  nota: string;
  incierto: boolean;
  generacion: MutableRefObject<number>;
  enviandoRef: MutableRefObject<boolean>;
  cargarDecision: () => Promise<void>;
  onRegistrada?: ((decision: DecisionRegistrada) => void) | undefined;
  onAbiertaChange: (abierta: boolean) => void;
  onIncierto?: ((casoId: string, inferenciaId: string, incierto: boolean) => void) | undefined;
  setPaso: (paso: Paso) => void;
  setDecision: (decision: DecisionRegistrada | null) => void;
  setIncierto: (incierto: boolean) => void;
  setErrores: (errores: Errores) => void;
}

/**
 * Registro de la conclusión médica y sus desenlaces inciertos.
 *
 * ## Cuándo usarlo
 * En la conclusión de una inferencia, para confirmar el envío y resolver los conflictos del servidor.
 * ## Cuándo no usarlo
 * Para consultar decisiones existentes; eso corresponde a `cargarDecision` del contenedor.
 * ## Anatomía
 * Estado de envío y de error, más `enviar`, que valida, registra y distingue decisión existente,
 * registro incierto y error definitivo.
 * ## Accesibilidad
 * No renderiza controles; el error de envío se anuncia desde la vista de la conclusión.
 * ## Responsive
 * No aplica estilos.
 */
export function useEnvioConclusion({
  inferencia,
  categoria,
  nota,
  incierto,
  generacion,
  enviandoRef,
  cargarDecision,
  onRegistrada,
  onAbiertaChange,
  onIncierto,
  setPaso,
  setDecision,
  setIncierto,
  setErrores,
}: ParametrosEnvio) {
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState(false);

  function resolverIncierto() {
    setIncierto(true);
    setPaso('confirmacion');
    onIncierto?.(inferencia.caso_id, inferencia.id, true);
  }

  async function enviar() {
    if (!categoria || enviandoRef.current || incierto) return;
    const pendientes = validarConclusion(categoria, nota);
    if (Object.keys(pendientes).length > 0) {
      setErrores(pendientes);
      setPaso('formulario');
      return;
    }
    enviandoRef.current = true;
    setEnviando(true);
    setErrorEnvio(false);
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
        await cargarDecision();
        return;
      }
      if (!(error instanceof DecisionRegistroInciertoError)) {
        setErrorEnvio(true);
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
      } catch {
        if (solicitud === generacion.current) resolverIncierto();
      }
    }
  }

  return { enviando, errorEnvio, setErrorEnvio, enviar };
}
