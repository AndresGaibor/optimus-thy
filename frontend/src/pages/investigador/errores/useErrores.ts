import { useCallback, useEffect, useRef, useState } from 'react';
import { type Errores, type FiltrosErrores, listarErrores } from '../../../api/errores';

interface EstadoErrores {
  datos: Errores | null;
  total: number;
  cargando: boolean;
  error: string | null;
  recargar: () => void;
}

/** Errores del modelo para los filtros elegidos; descarta respuestas viejas. */
export function useErrores(
  filtros: FiltrosErrores,
  limite: number,
  desplazamiento: number,
  rangoInvalido: boolean,
): EstadoErrores {
  const [datos, setDatos] = useState<Errores | null>(null);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const ultimaPeticion = useRef(0);

  const recargar = useCallback(() => setIntento((valor) => valor + 1), []);

  useEffect(() => {
    if (rangoInvalido) {
      setDatos(null);
      setTotal(0);
      setCargando(false);
      setError(null);
      return;
    }
    const peticion = ultimaPeticion.current + 1;
    ultimaPeticion.current = peticion;
    setCargando(true);
    setError(null);
    listarErrores(filtros, limite, desplazamiento)
      .then((respuesta) => {
        if (ultimaPeticion.current !== peticion) return;
        if (!respuesta.ok) {
          setError(respuesta.error);
          setDatos(null);
          setTotal(0);
          return;
        }
        setDatos(respuesta.data);
        setTotal(respuesta.data.total);
      })
      .finally(() => {
        if (ultimaPeticion.current === peticion) setCargando(false);
      });
  }, [filtros, limite, desplazamiento, rangoInvalido, intento]);

  return { datos, total, cargando, error, recargar };
}
