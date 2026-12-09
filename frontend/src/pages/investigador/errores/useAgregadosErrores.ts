import { useCallback, useEffect, useRef, useState } from 'react';
import {
  obtenerAgregadosErrores,
  type AgregadosErrores,
  type FiltrosErrores,
} from '../../../api/errores';

interface EstadoAgregados {
  agregados: AgregadosErrores | null;
  cargando: boolean;
  error: string | null;
  recargar: () => void;
}

/** Obtiene del servidor las distribuciones completas de los errores filtrados. */
export function useAgregadosErrores(
  filtros: FiltrosErrores,
  hayErrores: boolean,
  rangoInvalido: boolean,
): EstadoAgregados {
  const [agregados, setAgregados] = useState<AgregadosErrores | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const ultimaPeticion = useRef(0);

  const recargar = useCallback(() => setIntento((valor) => valor + 1), []);

  useEffect(() => {
    if (rangoInvalido || !hayErrores) {
      setAgregados(null);
      setCargando(false);
      setError(null);
      return;
    }
    const peticion = ultimaPeticion.current + 1;
    ultimaPeticion.current = peticion;
    setCargando(true);
    setError(null);
    void obtenerAgregadosErrores(filtros)
      .then((respuesta) => {
        if (ultimaPeticion.current !== peticion) return;
        if (!respuesta.ok) {
          setAgregados(null);
          setError(respuesta.error);
          return;
        }
        setAgregados(respuesta.data);
      })
      .finally(() => {
        if (ultimaPeticion.current === peticion) setCargando(false);
      });
    // Los filtros son valores primitivos; el objeto se recrea en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filtros.tipo,
    filtros.desde,
    filtros.hasta,
    filtros.modelo,
    hayErrores,
    rangoInvalido,
    intento,
  ]);

  return { agregados, cargando, error, recargar };
}
