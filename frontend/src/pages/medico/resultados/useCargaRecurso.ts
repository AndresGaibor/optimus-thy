import { useEffect, useRef, useState } from 'react';
import { clasificarErrorImagen, type MotivoErrorImagen } from './resultadoVistas';

interface EntradaCargaRecurso {
  url: string | null;
  contexto: string;
  refrescar: () => Promise<void>;
}

export interface CargaRecurso {
  estado: 'cargando' | 'disponible' | 'no_disponible';
  error: boolean;
  motivoError: MotivoErrorImagen | null;
  intento: number;
  actualizando: boolean;
  manejarCarga: () => void;
  manejarError: (urlFallida: string) => void;
  reintentar: () => Promise<void>;
}

/** Estado de carga, error y reintento de una representación del visor. */
export function useCargaRecurso({ url, contexto, refrescar }: EntradaCargaRecurso): CargaRecurso {
  const [estado, setEstado] = useState<'cargando' | 'disponible' | 'no_disponible'>(
    url ? 'cargando' : 'no_disponible',
  );
  const [error, setError] = useState(false);
  const [motivoError, setMotivoError] = useState<MotivoErrorImagen | null>(null);
  const [intento, setIntento] = useState(0);
  const [actualizando, setActualizando] = useState(false);
  const contextoActual = useRef(contexto);
  contextoActual.current = contexto;

  useEffect(() => {
    setError(false);
    setMotivoError(null);
    setIntento(0);
    setEstado(url ? 'cargando' : 'no_disponible');
  }, [url, contexto]);

  const manejarCarga = () => {
    if (contextoActual.current === contexto) setEstado('disponible');
  };

  const manejarError = (urlFallida: string) => {
    setError(true);
    setEstado('no_disponible');
    setMotivoError('carga');
    const esperado = contexto;
    void clasificarErrorImagen(urlFallida).then((motivo) => {
      if (contextoActual.current === esperado) setMotivoError(motivo);
    });
  };

  const reintentar = async () => {
    if (!url || actualizando) return;
    setActualizando(true);
    setError(false);
    setMotivoError(null);
    setEstado('cargando');
    setIntento((valor) => valor + 1);
    try {
      await refrescar();
    } catch {
      setError(true);
      setEstado('no_disponible');
    } finally {
      setActualizando(false);
    }
  };

  return {
    estado,
    error,
    motivoError,
    intento,
    actualizando,
    manejarCarga,
    manejarError,
    reintentar,
  };
}
