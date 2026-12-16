import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { obtenerPaciente, type CasoResumen, type PacienteDetalle } from '../../api/pacientes';

interface EstadoCarga {
  pacienteId: string;
  cargando: boolean;
  error: string | null;
}

export interface InferenciaPaciente {
  paciente: PacienteDetalle | null;
  cargando: boolean;
  error: string | null;
  errorCaso: string | null;
  casos: CasoResumen[];
  casoId: string;
  casoSeleccionado: CasoResumen | null;
  imagenId: string | null;
  cambiarCaso: (id: string) => void;
  cambiarImagen: (id: string | null) => void;
  recargar: () => void;
}

/** Carga el paciente y resuelve el caso exclusivamente desde datos verificados y URL. */
export function useInferenciaPaciente(pacienteId: string): InferenciaPaciente {
  const [datos, setDatos] = useState<{ id: string; paciente: PacienteDetalle } | null>(null);
  const [estado, setEstado] = useState<EstadoCarga>({
    pacienteId,
    cargando: true,
    error: null,
  });
  const [parametros, setParametros] = useSearchParams();
  const setterParametros = useRef(setParametros);
  setterParametros.current = setParametros;
  const solicitud = useRef(0);
  const ultimoPacienteId = useRef(pacienteId);

  const cargar = useCallback(async () => {
    const actual = ++solicitud.current;
    setEstado({ pacienteId, cargando: true, error: null });
    try {
      const resultado = await obtenerPaciente(pacienteId);
      if (actual !== solicitud.current) return;
      if (resultado.ok) {
        setDatos({ id: pacienteId, paciente: resultado.data });
        setEstado({ pacienteId, cargando: false, error: null });
      } else {
        setDatos(null);
        setEstado({
          pacienteId,
          cargando: false,
          error:
            resultado.status === 401
              ? 'Tu sesión ha expirado. Inicia sesión para continuar.'
              : resultado.status === 404
                ? 'No se encontró el paciente o no pertenece a tu institución.'
                : resultado.status === 403
                  ? 'No tienes permiso para consultar este paciente.'
                  : 'No se pudo cargar el paciente. Reintenta la operación.',
        });
      }
    } catch {
      if (actual !== solicitud.current) return;
      setDatos(null);
      setEstado({
        pacienteId,
        cargando: false,
        error: 'No se pudo cargar el paciente por un problema de conexión.',
      });
    }
  }, [pacienteId]);

  useEffect(() => {
    if (ultimoPacienteId.current !== pacienteId) {
      ultimoPacienteId.current = pacienteId;
      setterParametros.current(
        (anteriores) => {
          const siguientes = new URLSearchParams(anteriores);
          siguientes.delete('caso');
          siguientes.delete('imagen');
          return siguientes;
        },
        { replace: true },
      );
    }
    void cargar();
    return () => {
      solicitud.current += 1;
    };
  }, [cargar, pacienteId]);

  const paciente = datos?.id === pacienteId ? datos.paciente : null;
  const cargando = estado.pacienteId !== pacienteId || estado.cargando;
  const error = estado.pacienteId === pacienteId ? estado.error : null;
  const casos = useMemo(() => paciente?.casos ?? [], [paciente]);
  const casoUrl = parametros.get('caso');
  const imagenId = parametros.get('imagen');
  const casoExplícito = casoUrl !== null;
  const casoSolicitado = casos.find((caso) => caso.id === casoUrl) ?? null;
  const casoSeleccionado = casoExplícito
    ? casoSolicitado
    : casos.length === 1
      ? (casos[0] ?? null)
      : null;
  const errorCaso =
    casoExplícito && !casoSolicitado
      ? 'El caso solicitado no pertenece a este paciente o no está disponible. Selecciona un caso para continuar.'
      : null;

  const cambiarCaso = useCallback(
    (id: string) => {
      if (!casos.some((caso) => caso.id === id)) return;
      setParametros((anteriores) => {
        const siguientes = new URLSearchParams(anteriores);
        siguientes.set('caso', id);
        siguientes.delete('imagen');
        return siguientes;
      });
    },
    [casos, setParametros],
  );

  const cambiarImagen = useCallback(
    (id: string | null) => {
      setParametros((anteriores) => {
        const siguientes = new URLSearchParams(anteriores);
        if (id === null || id.trim() === '') siguientes.delete('imagen');
        else siguientes.set('imagen', id);
        return siguientes;
      });
    },
    [setParametros],
  );

  return {
    paciente,
    cargando,
    error,
    errorCaso,
    casos,
    casoId: casoSeleccionado?.id ?? '',
    casoSeleccionado,
    imagenId,
    cambiarCaso,
    cambiarImagen,
    recargar: () => void cargar(),
  };
}
