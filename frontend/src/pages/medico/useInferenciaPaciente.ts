import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { obtenerPaciente, type CasoResumen, type PacienteDetalle } from '../../api/pacientes';

export interface InferenciaPaciente {
  paciente: PacienteDetalle | null;
  cargando: boolean;
  error: string | null;
  casos: CasoResumen[];
  casoId: string;
  casoSeleccionado: CasoResumen | null;
  cambiarCaso: (id: string) => void;
  recargar: () => void;
}

/** Paciente de la pantalla de inferencia, con su caso seleccionado por id. */
export function useInferenciaPaciente(pacienteId: string): InferenciaPaciente {
  const [paciente, setPaciente] = useState<PacienteDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [parametros, setParametros] = useSearchParams();
  const casoUrl = parametros.get('caso');
  const [casoId, setCasoId] = useState(casoUrl ?? '');
  const solicitud = useRef(0);

  const cargar = useCallback(async () => {
    const actual = ++solicitud.current;
    setCargando(true);
    setError(null);
    try {
      const resultado = await obtenerPaciente(pacienteId);
      if (actual !== solicitud.current) return;
      if (!resultado.ok) {
        setPaciente(null);
        setCasoId('');
        setError(
          resultado.status === 404
            ? 'No se encontró el paciente o no pertenece a tu institución.'
            : resultado.status === 403
              ? 'Tu rol no permite consultar este paciente.'
              : 'No se pudo cargar el paciente. Reintenta la operación.',
        );
        return;
      }
      setPaciente(resultado.data);
      setCasoId((actualCaso) => {
        if (resultado.data.casos.some((caso) => caso.id === actualCaso)) return actualCaso;
        if (casoUrl && resultado.data.casos.some((caso) => caso.id === casoUrl)) return casoUrl;
        return resultado.data.casos[resultado.data.casos.length - 1]?.id ?? '';
      });
    } catch {
      if (actual !== solicitud.current) return;
      setPaciente(null);
      setCasoId('');
      setError('No se pudo cargar el paciente por un problema de conexión.');
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [pacienteId, casoUrl]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(
    () => () => {
      solicitud.current += 1;
    },
    [],
  );

  const casos = paciente?.casos ?? [];
  const casoSeleccionado = casos.find((caso) => caso.id === casoId) ?? null;
  const cambiarCaso = useCallback(
    (id: string) => {
      setCasoId(id);
      const siguientes = new URLSearchParams(parametros);
      siguientes.set('caso', id);
      setParametros(siguientes, { replace: true });
    },
    [parametros, setParametros],
  );

  return {
    paciente,
    cargando,
    error,
    casos,
    casoId,
    casoSeleccionado,
    cambiarCaso,
    recargar: () => void cargar(),
  };
}
