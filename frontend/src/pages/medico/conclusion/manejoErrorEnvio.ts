import type { MutableRefObject } from 'react';
import {
  consultarDecision,
  DecisionAccesoError,
  DecisionExistenteError,
  DecisionRegistroError,
  DecisionRegistroInciertoError,
  DecisionSinConsentimientoError,
  DecisionValidacionError,
  type DecisionRegistrada,
} from '../../../api/decisiones';
import type { EntradaDecision, ResultadoCorreccion } from '../../../api/decisiones';
import type { CategoriaConclusion, Errores, InferenciaResumen, Paso } from './compartidos';

export function coincideBorrador(
  registrada: DecisionRegistrada,
  categoria: string,
  resultadoCorregido: string,
  nota: string,
  autorIdEsperado?: string | null,
): boolean {
  if (!autorIdEsperado || registrada.autor.id !== autorIdEsperado) return false;
  const corregidoEsperado = categoria === 'corrige' ? resultadoCorregido : null;
  return (
    registrada.decision === categoria &&
    (registrada.resultado_corregido ?? null) === corregidoEsperado &&
    (registrada.observaciones ?? '').trim() === nota.trim()
  );
}

export function construirEntrada(
  categoria: CategoriaConclusion,
  resultadoCorregido: ResultadoCorreccion | '',
  nota: string,
): EntradaDecision {
  return categoria === 'corrige'
    ? {
        decision: categoria,
        resultado_corregido: resultadoCorregido || null,
        observaciones: nota.trim(),
      }
    : { decision: categoria, observaciones: nota.trim() };
}

interface ContextoErrorEnvio {
  error: unknown;
  inferencia: InferenciaResumen;
  autorIdEsperado: string | null;
  categoria: CategoriaConclusion;
  resultadoCorregido: ResultadoCorreccion | '';
  nota: string;
  solicitud: number;
  generacion: MutableRefObject<number>;
  cargarDecision: () => Promise<void>;
  confirmarRegistro: (registrada: DecisionRegistrada) => void;
  resolverIncierto: () => void;
  onIncierto?: ((casoId: string, inferenciaId: string, incierto: boolean) => void) | undefined;
  onRegistrada?: ((decision: DecisionRegistrada) => void) | undefined;
  setErrorAcceso: (status: 401 | 403 | 404 | null) => void;
  setErrorCodigo: (codigo: string | null) => void;
  setErrorEnvio: (error: boolean) => void;
  setErrores: (errores: Errores) => void;
  setPaso: (paso: Paso) => void;
  setDecision: (decision: DecisionRegistrada | null) => void;
  setIncierto: (incierto: boolean) => void;
  setConflictoConcurrente: (conflicto: boolean) => void;
}

/** Traduce errores de envío a estado visible, conservando borrador y reconciliando incertidumbre. */
export async function manejarErrorEnvio({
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
}: ContextoErrorEnvio): Promise<void> {
  if (error instanceof DecisionExistenteError) {
    setConflictoConcurrente(true);
    setIncierto(true);
    onIncierto?.(inferencia.caso_id, inferencia.id, true);
    await cargarDecision();
    return;
  }
  if (error instanceof DecisionSinConsentimientoError) {
    setErrorCodigo('sin_consentimiento');
    setErrorEnvio(true);
    setIncierto(false);
    onIncierto?.(inferencia.caso_id, inferencia.id, false);
    setPaso('confirmacion');
    return;
  }
  if (error instanceof DecisionValidacionError) {
    if (error.codigo === 'correccion_sin_cambio') {
      setErrores({
        resultadoCorregido:
          'La clasificación corregida debe ser distinta de la clasificación original de IA.',
      });
    } else {
      setErrores({
        nota: 'Revisa el formato de la conclusión; el servidor rechazó los datos.',
      });
    }
    setErrorEnvio(false);
    setIncierto(false);
    onIncierto?.(inferencia.caso_id, inferencia.id, false);
    setPaso('formulario');
    return;
  }
  if (error instanceof DecisionAccesoError) {
    setErrorAcceso(error.status);
    setPaso('confirmacion');
    return;
  }
  if (error instanceof DecisionRegistroError) {
    setErrorEnvio(true);
    setErrorCodigo(error.codigo ?? null);
    setIncierto(false);
    onIncierto?.(inferencia.caso_id, inferencia.id, false);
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
    if (coincideBorrador(encontrada, categoria, resultadoCorregido, nota, autorIdEsperado)) {
      confirmarRegistro(encontrada);
      return;
    }
    setConflictoConcurrente(true);
    setDecision(encontrada);
    setPaso('lectura');
    setIncierto(false);
    setErrorEnvio(false);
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
