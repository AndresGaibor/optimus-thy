import { useCallback, useEffect, useRef, useState } from 'react';
import {
  obtenerEstadoFicha,
  obtenerHistorialFicha,
  type EstadoFicha,
  type VersionFicha,
} from '../../api/fichas';

/** Estado e historial de la ficha, con cargas independientes y respuestas obsoletas descartadas. */
export function useCargaFicha(casoId: string) {
  const [estado, setEstado] = useState<EstadoFicha | null>(null);
  const [versiones, setVersiones] = useState<VersionFicha[]>([]);
  const [cargandoEstado, setCargandoEstado] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorEstado, setErrorEstado] = useState<string | null>(null);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const peticiones = useRef({ estado: 0, historial: 0 });

  const cargarEstado = useCallback(async () => {
    const actual = ++peticiones.current.estado;
    if (casoId === '') return;
    setCargandoEstado(true);
    setErrorEstado(null);
    try {
      const datos = await obtenerEstadoFicha(casoId);
      if (actual !== peticiones.current.estado) return;
      setEstado(datos);
    } catch {
      if (actual !== peticiones.current.estado) return;
      setEstado(null);
      setErrorEstado('No se pudo cargar el estado de la ficha.');
    } finally {
      if (actual === peticiones.current.estado) setCargandoEstado(false);
    }
  }, [casoId]);

  const cargarHistorial = useCallback(async (): Promise<boolean> => {
    const actual = ++peticiones.current.historial;
    if (casoId === '') return false;
    setCargandoHistorial(true);
    setErrorHistorial(null);
    try {
      const datos = await obtenerHistorialFicha(casoId);
      if (actual !== peticiones.current.historial) return false;
      setVersiones(Array.isArray(datos) ? datos : []);
      return true;
    } catch {
      if (actual !== peticiones.current.historial) return false;
      setErrorHistorial('No se pudo cargar el historial de la ficha.');
      return false;
    } finally {
      if (actual === peticiones.current.historial) setCargandoHistorial(false);
    }
  }, [casoId]);

  useEffect(() => {
    setEstado(null);
    setVersiones([]);
    void cargarEstado();
    void cargarHistorial();
  }, [cargarEstado, cargarHistorial]);

  useEffect(
    () => () => {
      peticiones.current.estado += 1;
      peticiones.current.historial += 1;
    },
    [],
  );

  return {
    estado,
    setEstado,
    versiones,
    setVersiones,
    cargandoEstado,
    cargandoHistorial,
    errorEstado,
    errorHistorial,
    setErrorHistorial,
    cargarEstado,
    cargarHistorial,
  };
}
