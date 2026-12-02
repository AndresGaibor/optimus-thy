import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cerrarFicha,
  obtenerEstadoFicha,
  obtenerHistorialFicha,
  reabrirFicha,
  type EstadoFicha,
  type VersionFicha,
} from '../../api/fichas';

export type AccionFicha = 'cerrar' | 'reabrir';

/** Estado e historial de la ficha con cargas independientes y acciones protegidas. */
export function useEstadoFicha(casoId: string) {
  const [estado, setEstado] = useState<EstadoFicha | null>(null);
  const [versiones, setVersiones] = useState<VersionFicha[]>([]);
  const [cargandoEstado, setCargandoEstado] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorEstado, setErrorEstado] = useState<string | null>(null);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const peticiones = useRef({ estado: 0, historial: 0 });
  const operando = useRef(false);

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

  const cargarHistorial = useCallback(async () => {
    const actual = ++peticiones.current.historial;
    if (casoId === '') return;
    setCargandoHistorial(true);
    setErrorHistorial(null);
    try {
      const datos = await obtenerHistorialFicha(casoId);
      if (actual !== peticiones.current.historial) return;
      setVersiones(Array.isArray(datos) ? datos : []);
    } catch {
      if (actual !== peticiones.current.historial) return;
      setVersiones([]);
      setErrorHistorial('No se pudo cargar el historial de la ficha.');
    } finally {
      if (actual === peticiones.current.historial) setCargandoHistorial(false);
    }
  }, [casoId]);

  useEffect(() => {
    setEstado(null);
    setVersiones([]);
    setErrorAccion(null);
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

  const ejecutar = useCallback(
    async (accion: AccionFicha): Promise<boolean> => {
      if (operando.current || !estado) return false;
      operando.current = true;
      setProcesando(true);
      setErrorAccion(null);
      try {
        const actualizado =
          accion === 'cerrar' ? await cerrarFicha(casoId) : await reabrirFicha(casoId);
        setEstado(actualizado);
        await cargarHistorial();
        return true;
      } catch {
        setErrorAccion(
          accion === 'cerrar'
            ? 'No se pudo cerrar la ficha clínica.'
            : 'No se pudo reabrir la ficha clínica.',
        );
        return false;
      } finally {
        operando.current = false;
        setProcesando(false);
      }
    },
    [cargarHistorial, casoId, estado],
  );

  return {
    estado,
    versiones,
    cargandoEstado,
    cargandoHistorial,
    errorEstado,
    errorHistorial,
    errorAccion,
    procesando,
    cargarEstado,
    cargarHistorial,
    ejecutar,
  };
}
