import { useCallback, useEffect, useRef, useState } from 'react';
import { listarResultadosGuardados, type ResultadoGuardado } from '../../api/resultados';

export const LIMITE_POR_PAGINA = 20;
const ERROR_CARGA = 'No se pudieron cargar los resultados. Reintenta la operación.';
export const ERROR_RANGO = 'La fecha «Desde» no puede ser posterior a la fecha «Hasta».';

interface Opciones {
  paciente: string;
  desde: string;
  hasta: string;
  clase: string;
  estadoRevision: 'pendiente' | 'revisada' | '';
  orden: 'creado_en' | 'resultado' | 'revisada' | 'paciente';
  direccion: 'asc' | 'desc';
  desplazamiento: number;
  rangoValido: boolean;
}

/** Consulta institucional con descarte de respuestas viejas y paginación real. */
export function useResultadosGuardados({
  paciente,
  desde,
  hasta,
  clase,
  estadoRevision,
  orden,
  direccion,
  desplazamiento,
  rangoValido,
}: Opciones) {
  const [resultados, setResultados] = useState<ResultadoGuardado[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const solicitud = useRef(0);

  const cargar = useCallback(async () => {
    const actual = ++solicitud.current;
    setError(null);
    if (!rangoValido) {
      setCargando(false);
      setResultados([]);
      setTotal(0);
      setError(ERROR_RANGO);
      return;
    }
    setCargando(true);
    try {
      const datos = await listarResultadosGuardados({
        ...(paciente ? { paciente } : {}),
        ...(desde ? { desde } : {}),
        ...(hasta ? { hasta } : {}),
        ...(clase ? { clase } : {}),
        ...(estadoRevision ? { revision: estadoRevision } : {}),
        orden,
        direccion,
        limite: LIMITE_POR_PAGINA,
        desplazamiento,
      });
      if (actual !== solicitud.current) return;
      setResultados(datos.items);
      setTotal(datos.total);
    } catch {
      if (actual !== solicitud.current) return;
      setResultados([]);
      setTotal(0);
      setError(ERROR_CARGA);
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [
    paciente,
    desde,
    hasta,
    clase,
    estadoRevision,
    orden,
    direccion,
    desplazamiento,
    rangoValido,
  ]);

  useEffect(() => {
    void cargar();
  }, [cargar, revision]);

  useEffect(
    () => () => {
      solicitud.current += 1;
    },
    [],
  );

  const recargar = useCallback(() => setRevision((valor) => valor + 1), []);

  return { resultados, total, cargando, error, recargar };
}
