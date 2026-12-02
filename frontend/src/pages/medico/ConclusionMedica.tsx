import { useCallback, useEffect, useRef, useState } from 'react';
import { consultarDecision, type DecisionRegistrada } from '../../api/decisiones';
import { clasificarResultado } from './resultadosFormato';
import { ConclusionVista } from './conclusion/ConclusionVista';
import {
  CATEGORIAS,
  type CategoriaConclusion,
  type Errores,
  type InferenciaResumen,
  type Paso,
} from './conclusion/compartidos';
import { useEnvioConclusion } from './conclusion/useEnvioConclusion';
import { validarConclusion } from './conclusion/validacion';

interface ConclusionMedicaProps {
  abierta: boolean;
  onAbiertaChange: (abierta: boolean) => void;
  inferencia: InferenciaResumen;
  onRegistrada?: (decision: DecisionRegistrada) => void;
  /**
   * Decisión ya conocida por el contenedor. `undefined` obliga a consultar;
   * `null` indica que la consulta ya se hizo y no existe una conclusión.
   */
  decisionInicial?: DecisionRegistrada | null;
  /**
   * `true` conserva un registro incierto entre aperturas: ignora el atajo de
   * `decisionInicial` y consulta la decisión real antes de mostrar el formulario.
   */
  inciertoInicial?: boolean;
  /** Notifica el estado incierto para que el contenedor lo conserve por caso e inferencia. */
  onIncierto?: (casoId: string, inferenciaId: string, incierto: boolean) => void;
}

/**
 * Conclusión del médico, separada de la predicción del modelo.
 *
 * Consulta si la inferencia ya tiene una decisión y, si no, envía la conclusión
 * al servidor. La inferencia original nunca se modifica desde aquí.
 *
 * El estado incierto lo conserva el contenedor en memoria mientras la página
 * siga abierta; si el usuario abandona la pantalla, esa memoria se pierde y la
 * consulta al servidor vuelve a ser la única forma de determinarlo.
 */
export function ConclusionMedica({
  abierta,
  onAbiertaChange,
  inferencia,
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
  const [incierto, setIncierto] = useState(inciertoInicial);
  const enviandoRef = useRef(false);
  const generacion = useRef(0);
  const consultaHecha = useRef(false);
  const identidadRef = useRef({ inferenciaId: inferencia.id, decisionInicial });
  const inciertoInicialRef = useRef(inciertoInicial);
  const callbacksRef = useRef({ onRegistrada, onIncierto });
  inciertoInicialRef.current = inciertoInicial;
  callbacksRef.current = { onRegistrada, onIncierto };

  const resultado = clasificarResultado(inferencia.resultado);
  const etiquetaCategoria =
    CATEGORIAS.find((opcion) => opcion.valor === categoria)?.etiqueta ?? '—';

  const cargarDecision = useCallback(async () => {
    const solicitud = ++generacion.current;
    setErrorConsulta(false);
    setPaso('consulta');
    try {
      const encontrada = await consultarDecision(inferencia.caso_id, inferencia.id);
      if (solicitud !== generacion.current) return;
      if (encontrada) {
        setDecision(encontrada);
        setPaso('lectura');
        setIncierto(false);
        callbacksRef.current.onIncierto?.(inferencia.caso_id, inferencia.id, false);
        callbacksRef.current.onRegistrada?.(encontrada);
        return;
      }
      if (inciertoInicialRef.current) {
        setIncierto(true);
        setPaso('confirmacion');
        callbacksRef.current.onIncierto?.(inferencia.caso_id, inferencia.id, true);
        return;
      }
      setDecision(null);
      setPaso('formulario');
    } catch {
      if (solicitud !== generacion.current) return;
      setErrorConsulta(true);
    }
  }, [inferencia.caso_id, inferencia.id]);

  const { enviando, errorEnvio, setErrorEnvio, enviar } = useEnvioConclusion({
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
  });

  useEffect(() => {
    const anterior = identidadRef.current;
    if (anterior.inferenciaId === inferencia.id && anterior.decisionInicial === decisionInicial) {
      return;
    }
    identidadRef.current = { inferenciaId: inferencia.id, decisionInicial };
    consultaHecha.current = false;
    setDecision(inciertoInicial ? null : (decisionInicial ?? null));
    setPaso(pasoInicial);
    setCategoria('');
    setNota('');
    setErrores({});
    setErrorEnvio(false);
    setErrorConsulta(false);
    setIncierto(inciertoInicial);
    generacion.current += 1;
  }, [inferencia.id, decisionInicial, inciertoInicial, pasoInicial, setErrorEnvio]);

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
    if (!siguiente && (enviandoRef.current || enviando)) return;
    if (!siguiente) {
      setCategoria('');
      setNota('');
      setErrores({});
      setErrorEnvio(false);
      setErrorConsulta(false);
      setIncierto(inciertoInicial);
      setPaso(decision ? 'lectura' : conocida ? 'formulario' : 'consulta');
    }
    onAbiertaChange(siguiente);
  }

  function revisar() {
    if (enviandoRef.current || incierto) return;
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
      incierto={incierto}
      inferencia={inferencia}
      resultado={resultado}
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
      onCerrar={() => cambiarApertura(false)}
      enviando={enviando}
    />
  );
}
