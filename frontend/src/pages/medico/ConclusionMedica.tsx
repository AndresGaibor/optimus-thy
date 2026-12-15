import { useCallback, useEffect, useRef, useState } from 'react';
import {
  consultarDecision,
  DecisionAccesoError,
  type DecisionRegistrada,
} from '../../api/decisiones';
import { clasificarResultado } from './resultadosFormato';
import { ConclusionVista } from './conclusion/ConclusionVista';
import {
  CATEGORIAS,
  type CategoriaConclusion,
  type ConclusionMedicaProps,
  type Errores,
  type Paso,
} from './conclusion/compartidos';
import { useEnvioConclusion } from './conclusion/useEnvioConclusion';
import { useReinicioIdentidadConclusion } from './conclusion/useReinicioIdentidadConclusion';
import { validarConclusion } from './conclusion/validacion';
export function ConclusionMedica({
  abierta,
  onAbiertaChange,
  inferencia,
  bloqueado = false,
  contextoVerificado = true,
  contextoClinico,
  reintentoUsadoInicial = false,
  onReintentoIncierto,
  onRegistrada,
  decisionInicial,
  inciertoInicial = false,
  onIncierto,
}: ConclusionMedicaProps) {
  const conocida = decisionInicial !== undefined;
  const pasoInicial: Paso = inciertoInicial
    ? 'consulta'
    : decisionInicial
      ? 'lectura'
      : conocida
        ? 'formulario'
        : 'consulta';
  const [paso, setPaso] = useState<Paso>(pasoInicial);
  const [decision, setDecision] = useState<DecisionRegistrada | null>(
    inciertoInicial ? null : (decisionInicial ?? null),
  );
  const [categoria, setCategoria] = useState<CategoriaConclusion | ''>('');
  const [nota, setNota] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [errorConsulta, setErrorConsulta] = useState(false);
  const [errorAcceso, setErrorAcceso] = useState<401 | 403 | 404 | null>(null);
  const [reintentoDisponible, setReintentoDisponible] = useState(false);
  const [incierto, setIncierto] = useState(inciertoInicial);
  const permitido = !bloqueado && contextoVerificado;
  const enviandoRef = useRef(false);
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

  const resultado = clasificarResultado(inferencia.resultado);
  const etiquetaCategoria =
    CATEGORIAS.find((opcion) => opcion.valor === categoria)?.etiqueta ?? '—';

  const cargarDecision = useCallback(async () => {
    const solicitud = ++generacion.current;
    setErrorConsulta(false);
    setErrorAcceso(null);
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
        callbacksRef.current.onRegistrada?.(encontrada);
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
  }, [inferencia.caso_id, inferencia.id, notificarIncierto, reintentoUsadoInicial]);

  const { enviando, errorEnvio, setErrorEnvio, enviar } = useEnvioConclusion({
    inferencia,
    categoria,
    nota,
    incierto,
    puedeRegistrar: permitido,
    reintentoUsado: reintentoUsadoInicial,
    reintentoDisponible,
    setReintentoDisponible,
    generacion,
    enviandoRef,
    cargarDecision,
    onRegistrada,
    onAbiertaChange,
    onIncierto: notificarIncierto,
    onReintentoIncierto,
    setErrorAcceso,
    setPaso,
    setDecision,
    setIncierto,
    setErrores,
  });

  useReinicioIdentidadConclusion({
    inferenciaId: inferencia.id,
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
      enviandoRef.current = false;
    },
    [],
  );

  function cambiarApertura(siguiente: boolean) {
    if ((siguiente && !permitido) || (!siguiente && (enviandoRef.current || enviando))) return;
    if (!siguiente) {
      if (!incierto) {
        setCategoria('');
        setNota('');
        setErrores({});
      }
      setErrorEnvio(false);
      setErrorConsulta(false);
      setIncierto(inciertoInicial);
      setPaso(decision ? 'lectura' : conocida ? 'formulario' : 'consulta');
    }
    onAbiertaChange(siguiente);
  }

  function revisar() {
    if (!permitido || enviandoRef.current || incierto) return;
    const siguientes = validarConclusion(categoria, nota);
    setErrores(siguientes);
    if (Object.keys(siguientes).length === 0) setPaso('confirmacion');
  }

  return (
    <ConclusionVista
      abierta={abierta}
      onOpenChange={cambiarApertura}
      paso={paso}
      decision={decision}
      errorConsulta={errorConsulta}
      errorEnvio={errorEnvio}
      errorAcceso={errorAcceso}
      incierto={incierto}
      inferencia={inferencia}
      resultado={resultado}
      contextoClinico={contextoClinico}
      etiquetaCategoria={etiquetaCategoria}
      categoria={categoria}
      nota={nota}
      errores={errores}
      onCategoriaChange={setCategoria}
      onNotaChange={setNota}
      onConsultar={() => void cargarDecision()}
      onVolver={() => setPaso('formulario')}
      onRevisar={revisar}
      onEnviar={() => void enviar()}
      enviando={enviando}
      reintentoDisponible={reintentoDisponible}
      puedeRegistrar={permitido}
    />
  );
}
