import { useCallback, useEffect, useRef, useState } from 'react';
import { listarErrores, type ErrorPrediccion, type FiltrosErrores } from '../../../api/errores';

interface EstadoAgregados {
  items: ErrorPrediccion[];
  cargando: boolean;
  error: string | null;
  recargar: () => void;
}

/** Obtiene todos los errores filtrados para calcular distribuciones completas. */
export function useAgregadosErrores(
  filtros: FiltrosErrores,
  total: number,
  itemsCompletos: ErrorPrediccion[] | null,
  rangoInvalido: boolean,
): EstadoAgregados {
  const [items, setItems] = useState<ErrorPrediccion[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const ultimaPeticion = useRef(0);

  const recargar = useCallback(() => setIntento((valor) => valor + 1), []);

  useEffect(() => {
    if (rangoInvalido || total === 0) {
      setItems([]);
      setCargando(false);
      setError(null);
      return;
    }
    if (itemsCompletos) {
      setItems(itemsCompletos);
      setCargando(false);
      setError(null);
      return;
    }

    const peticion = ultimaPeticion.current + 1;
    ultimaPeticion.current = peticion;
    setCargando(true);
    setError(null);
    listarErrores(filtros, total, 0)
      .then((respuesta) => {
        if (ultimaPeticion.current !== peticion) return;
        if (!respuesta.ok) {
          setItems([]);
          setError('No se pudieron calcular las distribuciones. Reintenta la operación.');
          return;
        }
        setItems(respuesta.data.items);
      })
      .finally(() => {
        if (ultimaPeticion.current === peticion) setCargando(false);
      });
  }, [filtros, total, itemsCompletos, rangoInvalido, intento]);

  return { items, cargando, error, recargar };
}
