import { useCallback, useEffect, useRef, useState } from 'react';
import { listarResultados, listarResultadosGuardados } from '../../../api/resultados';
import {
  filaDeInferencia,
  filaDeResultado,
  LIMITE_POR_PAGINA,
  type FilaHistorial,
} from './compartidos';

export interface ParametrosHistorial {
  /** Caso cuyo historial se consulta; vacío para el historial de la institución. */
  casoId?: string;
  paciente: string;
  desde: string;
  hasta: string;
  clase: string;
  desplazamiento: number;
  /** Un rango `desde > hasta` bloquea la consulta y descarta las filas anteriores. */
  rangoValido?: boolean;
}

export interface EstadoHistorial {
  filas: FilaHistorial[];
  /** Total real de inferencias del ámbito consultado. */
  total: number;
  cargando: boolean;
  error: string | null;
  recargar: () => void;
}

const ERROR_CARGA = 'Comprueba la conexión y vuelve a intentarlo.';

/**
 * Carga el historial institucional o el de un caso y descarta respuestas obsoletas.
 *
 * En el ámbito del caso descarga una sola vez y recorta la página en memoria, sin reordenar; en el
 * institucional delega la paginación en el servidor. No renderiza controles.
 */
export function useHistorial({
  casoId,
  paciente,
  desde,
  hasta,
  clase,
  desplazamiento,
  rangoValido = true,
}: ParametrosHistorial): EstadoHistorial {
  const [filas, setFilas] = useState<FilaHistorial[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [claveCargada, setClaveCargada] = useState<string | null>(null);
  const solicitud = useRef(0);

  const clave = casoId
    ? `caso:${casoId}`
    : `institucional:${paciente}|${desde}|${hasta}|${clase}|${desplazamiento}`;

  useEffect(() => {
    if (casoId) return;
    const actual = ++solicitud.current;
    setClaveCargada(clave);
    setError(null);
    setFilas([]);
    setTotal(0);
    if (!rangoValido) {
      setCargando(false);
      return () => {
        solicitud.current += 1;
      };
    }
    setCargando(true);
    void (async () => {
      try {
        const datos = await listarResultadosGuardados({
          ...(paciente ? { paciente } : {}),
          ...(desde ? { desde } : {}),
          ...(hasta ? { hasta } : {}),
          ...(clase ? { clase } : {}),
          limite: LIMITE_POR_PAGINA,
          desplazamiento,
        });
        if (actual !== solicitud.current) return;
        setFilas(datos.items.map(filaDeResultado));
        setTotal(datos.total);
      } catch {
        if (actual !== solicitud.current) return;
        setFilas([]);
        setTotal(0);
        setError(ERROR_CARGA);
      } finally {
        if (actual === solicitud.current) setCargando(false);
      }
    })();
    return () => {
      solicitud.current += 1;
    };
  }, [casoId, paciente, desde, hasta, clase, desplazamiento, rangoValido, revision, clave]);

  useEffect(() => {
    if (!casoId) return;
    const actual = ++solicitud.current;
    setClaveCargada(clave);
    setError(null);
    setFilas([]);
    setTotal(0);
    setCargando(true);
    void (async () => {
      try {
        const inferencias = await listarResultados(casoId);
        if (actual !== solicitud.current) return;
        setFilas(inferencias.map((inferencia) => filaDeInferencia(inferencia, casoId)));
      } catch {
        if (actual !== solicitud.current) return;
        setFilas([]);
        setError(ERROR_CARGA);
      } finally {
        if (actual === solicitud.current) setCargando(false);
      }
    })();
    return () => {
      solicitud.current += 1;
    };
  }, [casoId, revision, clave]);

  const recargar = useCallback(() => setRevision((valor) => valor + 1), []);

  const alDia = claveCargada === clave;
  const filasVisibles = !rangoValido
    ? []
    : alDia && casoId
      ? filas.slice(desplazamiento, desplazamiento + LIMITE_POR_PAGINA)
      : alDia
        ? filas
        : [];

  return {
    filas: filasVisibles,
    total: rangoValido && alDia ? (casoId ? filas.length : total) : 0,
    cargando: rangoValido && (cargando || !alDia),
    error,
    recargar,
  };
}
