import { useCallback, useEffect, useRef, useState } from 'react';
import { consultarDecision, type DecisionRegistrada } from '../../../api/decisiones';

/** Consulta aislada de la decisión médica; no modifica la inferencia. */
export function useConclusionMedica(casoId: string, inferenciaId: string) {
  const [decision, setDecision] = useState<DecisionRegistrada | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const generacion = useRef(0);

  const consultar = useCallback(async () => {
    const solicitud = ++generacion.current;
    setCargando(true);
    setError(false);
    try {
      const encontrada = await consultarDecision(casoId, inferenciaId);
      if (solicitud !== generacion.current) return;
      setDecision(encontrada);
    } catch {
      if (solicitud !== generacion.current) return;
      setDecision(null);
      setError(true);
    } finally {
      if (solicitud === generacion.current) setCargando(false);
    }
  }, [casoId, inferenciaId]);

  useEffect(() => {
    void consultar();
    return () => {
      generacion.current += 1;
    };
  }, [consultar]);

  const actualizar = useCallback((nueva: DecisionRegistrada) => {
    generacion.current += 1;
    setDecision(nueva);
    setError(false);
    setCargando(false);
  }, []);

  return { decision, cargando, error, recargar: consultar, actualizar };
}
