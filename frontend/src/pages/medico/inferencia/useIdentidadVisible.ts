import { useCallback, useEffect, useRef, useState } from 'react';
import { obtenerIdentidadPaciente, type IdentidadPaciente } from '../../../api/pacientes';

interface IdentidadVisible {
  identidad: IdentidadPaciente | null;
  cargando: boolean;
  error: string | null;
  mostrar: () => Promise<void>;
  ocultar: () => void;
}

/** Consulta autorizada de identidad bajo demanda; se limpia al cambiar paciente o sesión. */
export function useIdentidadVisible(
  pacienteId: string | undefined,
  permitido: boolean,
  claveSesion: string,
): IdentidadVisible {
  const [identidad, setIdentidad] = useState<IdentidadPaciente | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const solicitud = useRef(0);

  useEffect(() => {
    solicitud.current += 1;
    setIdentidad(null);
    setCargando(false);
    setError(null);
  }, [pacienteId, claveSesion]);

  useEffect(() => {
    if (permitido) return;
    solicitud.current += 1;
    setIdentidad(null);
    setCargando(false);
    setError(null);
  }, [permitido]);

  const mostrar = useCallback(async () => {
    if (!permitido || !pacienteId?.trim() || cargando) return;
    const actual = ++solicitud.current;
    setCargando(true);
    setError(null);
    try {
      const respuesta = await obtenerIdentidadPaciente(pacienteId);
      if (actual !== solicitud.current) return;
      if (!respuesta.ok) {
        setError(
          respuesta.status === 403
            ? 'No tienes permiso para consultar la identidad de este paciente.'
            : 'No se pudo mostrar la identidad. Reintenta.',
        );
        return;
      }
      setIdentidad(respuesta.data);
    } catch {
      if (actual === solicitud.current) setError('No se pudo mostrar la identidad. Reintenta.');
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [cargando, pacienteId, permitido]);

  const ocultar = useCallback(() => {
    solicitud.current += 1;
    setIdentidad(null);
    setError(null);
    setCargando(false);
  }, []);

  return { identidad, cargando, error, mostrar, ocultar };
}
