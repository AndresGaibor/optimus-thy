import { useCallback, useEffect, useRef, useState } from 'react';
import { buscarIdentidadPaciente } from '../../api/pacientes';
import type { BusquedaIdentidad } from '../../api/pacientes';
import type { BusquedaIdentidadActiva, ErrorBusquedaIdentidad } from './busquedaIdentidad';

/** Solicitud identificativa con descarte de respuestas viejas; solo mantiene estado en memoria. */
export function useBusquedaIdentidad() {
  const [busquedaActiva, setBusquedaActiva] = useState<BusquedaIdentidadActiva | null>(null);
  const [resultado, setResultado] = useState<BusquedaIdentidad | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<ErrorBusquedaIdentidad>(null);
  const solicitud = useRef(0);

  const ejecutar = useCallback(async (activa: BusquedaIdentidadActiva) => {
    const actual = ++solicitud.current;
    setCargando(true);
    setError(null);
    setResultado(null);
    try {
      const respuesta = await buscarIdentidadPaciente({
        tipo: activa.tipo,
        consulta: activa.consulta,
        incluir_archivados: activa.incluirArchivados,
        desplazamiento: activa.desplazamiento,
      });
      if (actual !== solicitud.current) return;
      if (!respuesta.ok) {
        setError(respuesta.status === 403 ? 'sin_permiso' : 'general');
        return;
      }
      setResultado(respuesta.data);
    } catch {
      if (actual !== solicitud.current) return;
      setError('general');
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, []);

  const limpiar = useCallback(() => {
    solicitud.current += 1;
    setResultado(null);
    setError(null);
    setCargando(false);
    setBusquedaActiva(null);
  }, []);

  useEffect(
    () => () => {
      solicitud.current += 1;
    },
    [],
  );

  return {
    busquedaActiva,
    setBusquedaActiva,
    resultado,
    cargando,
    error,
    ejecutar,
    limpiar,
  };
}
