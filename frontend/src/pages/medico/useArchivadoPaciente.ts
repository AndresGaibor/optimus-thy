import { useCallback, useRef, useState } from 'react';
import { archivarPaciente, desarchivarPaciente, type Paciente } from '../../api/pacientes';

interface Opciones {
  cargarPacientes: () => Promise<void> | void;
  desplazamiento: number;
  incluirArchivados: boolean;
  irAlInicio: () => void;
  avisar: (texto: string) => void;
}

interface ArchivadoPaciente {
  paciente: Paciente | null;
  cargando: boolean;
  error: string | null;
  abrir: (paciente: Paciente) => void;
  cerrar: () => void;
  confirmar: () => Promise<void>;
}

/** Archivado y desarchivado con confirmación previa y una sola operación a la vez. */
export function useArchivadoPaciente({
  cargarPacientes,
  desplazamiento,
  incluirArchivados,
  irAlInicio,
  avisar,
}: Opciones): ArchivadoPaciente {
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const procesando = useRef(false);

  const abrir = useCallback((elegido: Paciente) => {
    if (procesando.current) return;
    setError(null);
    setPaciente(elegido);
  }, []);

  const cerrar = useCallback(() => {
    if (procesando.current) return;
    setPaciente(null);
    setError(null);
  }, []);

  const confirmar = useCallback(async () => {
    if (!paciente || procesando.current) return;
    const desarchivar = paciente.archivado_en != null;
    procesando.current = true;
    setCargando(true);
    setError(null);
    try {
      const resultado = desarchivar
        ? await desarchivarPaciente(paciente.id)
        : await archivarPaciente(paciente.id);

      if (!resultado.ok) {
        setError(
          desarchivar
            ? 'No se pudo desarchivar el paciente. Reintenta la operación.'
            : 'No se pudo archivar el paciente. Reintenta la operación.',
        );
        return;
      }

      setPaciente(null);
      avisar(
        desarchivar ? 'Paciente desarchivado correctamente.' : 'Paciente archivado correctamente.',
      );
      if (!desarchivar && !incluirArchivados && desplazamiento > 0) {
        irAlInicio();
        return;
      }
      await cargarPacientes();
    } catch {
      setError(
        desarchivar
          ? 'No se pudo desarchivar el paciente. Reintenta la operación.'
          : 'No se pudo archivar el paciente. Reintenta la operación.',
      );
    } finally {
      procesando.current = false;
      setCargando(false);
    }
  }, [avisar, cargarPacientes, desplazamiento, incluirArchivados, irAlInicio, paciente]);

  return { paciente, cargando, error, abrir, cerrar, confirmar };
}
