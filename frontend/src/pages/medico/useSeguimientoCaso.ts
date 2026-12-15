import { useCallback, useEffect, useRef, useState } from 'react';
import { consultarTrabajo } from '../../api/trabajos';
import { aplicarRespuestaTrabajo } from './inferencia/aplicarRespuestaTrabajo';
import { iniciarSeguimiento } from './inferencia/iniciarSeguimiento';
import { INTERVALO_MS } from './inferencia/compartidos';
import {
  type EstadoSeguimiento,
  type OpcionesSeguimiento,
  type Seguimiento,
  type TrabajoSeguido,
} from './seguimientoTipos';
export function useSeguimientoCaso({
  casoId,
  alCompletar,
  alFallar,
}: OpcionesSeguimiento): Seguimiento {
  const [analizando, setAnalizando] = useState<string | null>(null);
  const [estadoTrabajo, setEstadoTrabajo] = useState<EstadoSeguimiento>(null);
  const [trabajoImagenId, setTrabajoImagenId] = useState<string | null>(null);
  const [trabajoInferenciaId, setTrabajoInferenciaId] = useState<string | null>(null);
  const [errorTrabajo, setErrorTrabajo] = useState<string | null>(null);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);
  const temporizador = useRef<number | null>(null);
  const generacion = useRef(0);
  const trabajo = useRef<TrabajoSeguido | null>(null);
  const consulta = useRef<{ gen: number; id: string } | null>(null);
  const completar = useRef(alCompletar);
  const fallar = useRef(alFallar);
  completar.current = alCompletar;
  fallar.current = alFallar;
  const limpiar = useCallback(() => {
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    temporizador.current = null;
  }, []);
  const detener = useCallback(() => {
    generacion.current += 1;
    limpiar();
    consulta.current = null;
    trabajo.current = null;
    setAnalizando(null);
    setEstadoTrabajo(null);
    setTrabajoImagenId(null);
    setTrabajoInferenciaId(null);
    setErrorTrabajo(null);
    setErrorConsulta(null);
  }, [limpiar]);
  useEffect(() => {
    generacion.current += 1;
    limpiar();
    trabajo.current = null;
    setAnalizando(null);
    setEstadoTrabajo(null);
    setTrabajoImagenId(null);
    setTrabajoInferenciaId(null);
    setErrorTrabajo(null);
    setErrorConsulta(null);
    return () => {
      generacion.current += 1;
      limpiar();
    };
  }, [casoId, limpiar]);
  const consultarRef = useRef<(id: string, gen: number) => void>(() => undefined);
  const programar = useCallback(
    (id: string) => {
      const gen = generacion.current;
      limpiar();
      temporizador.current = window.setTimeout(() => consultarRef.current(id, gen), INTERVALO_MS);
    },
    [limpiar],
  );
  const consultar = useCallback(
    async (id: string, gen: number) => {
      if (gen !== generacion.current || consulta.current?.gen === gen) return;
      consulta.current = { gen, id };
      try {
        const respuesta = await consultarTrabajo(id);
        if (gen !== generacion.current) return;
        const actual = trabajo.current;
        if (!actual) return;
        if (respuesta.inferencia_id !== undefined) {
          trabajo.current = { ...actual, inferenciaId: respuesta.inferencia_id };
          setTrabajoInferenciaId(respuesta.inferencia_id);
        }
        await aplicarRespuestaTrabajo(respuesta, {
          casoId,
          imagenId: actual.imagenId,
          alCompletar: completar.current,
          alFallar: fallar.current,
          programar,
          setEstado: setEstadoTrabajo,
          setAnalizando,
          setErrorTrabajo,
          setErrorConsulta,
        });
      } catch {
        if (gen !== generacion.current) return;
        setEstadoTrabajo('sin_confirmar');
        setErrorConsulta(
          'No se pudo confirmar el estado del trabajo. La inferencia puede seguir en el servidor; reintenta la consulta antes de iniciar otra.',
        );
      } finally {
        if (consulta.current?.gen === gen && consulta.current.id === id) consulta.current = null;
      }
    },
    [casoId, programar],
  );
  consultarRef.current = (id, gen) => {
    void consultar(id, gen);
  };
  const iniciar = useCallback(
    (respuesta: Parameters<Seguimiento['iniciar']>[0], imagenId: string) =>
      iniciarSeguimiento(respuesta, imagenId, {
        casoId,
        detener,
        guardarTrabajo: (actual) => {
          trabajo.current = actual;
        },
        completar: completar.current,
        fallar: fallar.current,
        programar,
        setAnalizando,
        setEstado: setEstadoTrabajo,
        setImagenId: setTrabajoImagenId,
        setInferenciaId: setTrabajoInferenciaId,
        setErrorTrabajo,
      }),
    [casoId, detener, programar],
  );
  const reintentarConsulta = useCallback(() => {
    const actual = trabajo.current;
    if (actual === null || estadoTrabajo !== 'sin_confirmar') return;
    void consultarRef.current(actual.id, generacion.current);
  }, [estadoTrabajo]);
  return {
    analizando,
    estadoTrabajo,
    trabajoImagenId,
    trabajoInferenciaId,
    errorTrabajo,
    errorConsulta,
    iniciar,
    reintentarConsulta,
    detener,
  };
}
