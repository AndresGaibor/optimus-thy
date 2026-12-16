import type { MutableRefObject } from 'react';
import {
  consultarDecision,
  DecisionAccesoError,
  type DecisionRegistrada,
} from '../../../api/decisiones';
import type { InferenciaResumen, Paso } from './compartidos';

interface ContextoConsultaDecision {
  inferencia: InferenciaResumen;
  generacion: MutableRefObject<number>;
  inciertoInicialRef: MutableRefObject<boolean>;
  reintentoUsadoInicial: boolean;
  notificarIncierto: (casoId: string, inferenciaId: string, incierto: boolean) => void;
  onRegistrada?: ((decision: DecisionRegistrada) => void) | undefined;
  setErrorConsulta: (error: boolean) => void;
  setErrorAcceso: (status: 401 | 403 | 404 | null) => void;
  setErrorCodigo: (codigo: string | null) => void;
  setPaso: (paso: Paso) => void;
  setDecision: (decision: DecisionRegistrada | null) => void;
  setReintentoDisponible: (disponible: boolean) => void;
  setIncierto: (incierto: boolean) => void;
}

/** Consulta la decisión existente y decide lectura, confirmación incierta o formulario. */
export async function ejecutarConsultaDecision({
  inferencia,
  generacion,
  inciertoInicialRef,
  reintentoUsadoInicial,
  notificarIncierto,
  onRegistrada,
  setErrorConsulta,
  setErrorAcceso,
  setErrorCodigo,
  setPaso,
  setDecision,
  setReintentoDisponible,
  setIncierto,
}: ContextoConsultaDecision): Promise<void> {
  const solicitud = ++generacion.current;
  setErrorConsulta(false);
  setErrorAcceso(null);
  setErrorCodigo(null);
  setPaso('consulta');
  try {
    const encontrada = await consultarDecision(inferencia.caso_id, inferencia.id);
    if (solicitud !== generacion.current) return;
    if (encontrada) {
      setDecision(encontrada);
      setErrorAcceso(null);
      setReintentoDisponible(false);
      setPaso('lectura');
      setIncierto(false);
      notificarIncierto(inferencia.caso_id, inferencia.id, false);
      onRegistrada?.(encontrada);
      return;
    }
    if (inciertoInicialRef.current) {
      setIncierto(true);
      setReintentoDisponible(!reintentoUsadoInicial);
      setPaso('confirmacion');
      notificarIncierto(inferencia.caso_id, inferencia.id, true);
      return;
    }
    setDecision(null);
    setReintentoDisponible(false);
    setPaso('formulario');
  } catch (error) {
    if (solicitud !== generacion.current) return;
    setErrorConsulta(true);
    if (error instanceof DecisionAccesoError) setErrorAcceso(error.status);
  }
}
