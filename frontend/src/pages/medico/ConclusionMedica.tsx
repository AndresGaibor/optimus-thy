import { useEffect, useRef } from 'react';
import { useSesionOpcional } from '../../session/SessionContext';
import { clasificarResultado } from './resultadosFormato';
import { ConclusionVista } from './conclusion/ConclusionVista';
import { CATEGORIAS, type ConclusionMedicaProps } from './conclusion/compartidos';
import { useAccionesConclusion } from './conclusion/useAccionesConclusion';
import { useEnvioConclusion } from './conclusion/useEnvioConclusion';
import { useEstadoConclusion } from './conclusion/useEstadoConclusion';

export function ConclusionMedica({
  abierta,
  onAbiertaChange,
  inferencia,
  usuarioId,
  bloqueado = false,
  contextoVerificado = true,
  contextoClinico,
  puedeEscribir = false,
  reintentoUsadoInicial = false,
  onReintentoIncierto,
  onRegistrada,
  decisionInicial,
  inciertoInicial = false,
  onIncierto,
}: ConclusionMedicaProps) {
  const permitido = !bloqueado && contextoVerificado;
  const puedeRegistrar = permitido && puedeEscribir;
  const enviandoRef = useRef(false);
  const sesion = useSesionOpcional();
  const autorIdEsperado = usuarioId !== undefined ? usuarioId : (sesion?.usuario?.id ?? null);
  const estado = useEstadoConclusion({
    abierta,
    inferencia,
    decisionInicial,
    inciertoInicial,
    reintentoUsadoInicial,
    onRegistrada,
    onIncierto,
  });
  useEffect(
    () => () => {
      enviandoRef.current = false;
    },
    [],
  );
  const { enviando, enviar } = useEnvioConclusion({
    inferencia,
    autorIdEsperado,
    categoria: estado.categoria,
    resultadoCorregido: estado.resultadoCorregido,
    nota: estado.nota,
    incierto: estado.incierto,
    puedeRegistrar,
    reintentoUsado: reintentoUsadoInicial,
    reintentoDisponible: estado.reintentoDisponible,
    setReintentoDisponible: estado.setReintentoDisponible,
    generacion: estado.generacion,
    enviandoRef,
    cargarDecision: estado.cargarDecision,
    onRegistrada,
    onAbiertaChange,
    onIncierto: estado.notificarIncierto,
    onReintentoIncierto,
    errorEnvio: estado.errorEnvio,
    setErrorEnvio: estado.setErrorEnvio,
    setErrorAcceso: estado.setErrorAcceso,
    setErrorCodigo: estado.setErrorCodigo,
    setPaso: estado.setPaso,
    setDecision: estado.setDecision,
    setIncierto: estado.setIncierto,
    setErrores: estado.setErrores,
    setConflictoConcurrente: estado.setConflictoConcurrente,
  });
  const acciones = useAccionesConclusion({
    decision: estado.decision,
    conocida: estado.conocida,
    paso: estado.paso,
    categoria: estado.categoria,
    resultadoCorregido: estado.resultadoCorregido,
    nota: estado.nota,
    avisoCierre: estado.avisoCierre,
    incierto: estado.incierto,
    inciertoInicial,
    permitido,
    puedeEscribir,
    enviando,
    enviandoRef,
    resultadoOriginal: inferencia.resultado,
    onAbiertaChange,
    setPaso: estado.setPaso,
    setIncierto: estado.setIncierto,
    setCategoria: estado.setCategoria,
    setResultadoCorregido: estado.setResultadoCorregido,
    setNota: estado.setNota,
    setErrores: estado.setErrores,
    setErrorConsulta: estado.setErrorConsulta,
    setErrorEnvio: estado.setErrorEnvio,
    setErrorCodigo: estado.setErrorCodigo,
    setAvisoCierre: estado.setAvisoCierre,
  });
  const resultado = clasificarResultado(inferencia.resultado);
  const etiquetaCategoria =
    CATEGORIAS.find((opcion) => opcion.valor === estado.categoria)?.etiqueta ?? '—';

  return (
    <ConclusionVista
      abierta={abierta}
      onOpenChange={acciones.cambiarApertura}
      paso={estado.paso}
      decision={estado.decision}
      conflictoConcurrente={estado.conflictoConcurrente}
      errorConsulta={estado.errorConsulta}
      errorEnvio={estado.errorEnvio}
      errorCodigo={estado.errorCodigo}
      errorAcceso={estado.errorAcceso}
      incierto={estado.incierto}
      inferencia={inferencia}
      resultado={resultado}
      contextoClinico={contextoClinico}
      etiquetaCategoria={etiquetaCategoria}
      categoria={estado.categoria}
      resultadoCorregido={estado.resultadoCorregido}
      nota={estado.nota}
      errores={estado.errores}
      avisoCierre={estado.avisoCierre}
      onCategoriaChange={acciones.cambiarCategoria}
      onResultadoCorregidoChange={acciones.cambiarResultadoCorregido}
      onNotaChange={acciones.cambiarNota}
      onConsultar={() => void estado.cargarDecision()}
      onVolver={acciones.volver}
      onRevisar={acciones.revisar}
      onEnviar={() => void enviar()}
      onSeguirEditando={acciones.seguirEditando}
      onCerrarSinGuardar={acciones.cerrarSinGuardar}
      enviando={enviando}
      reintentoDisponible={estado.reintentoDisponible}
      puedeRegistrar={puedeRegistrar}
    />
  );
}
