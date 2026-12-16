import { useState } from 'react';
import { descargarReporte, type ResultadoGuardado } from '../../api/resultados';

/** Descarga PDF y expone su estado para las acciones del listado institucional. */
export function useDescargaReporte() {
  const [descargandoId, setDescargandoId] = useState<string | null>(null);
  const [errorDescarga, setErrorDescarga] = useState(false);

  async function descargar(resultado: ResultadoGuardado) {
    if (descargandoId !== null) return;
    setErrorDescarga(false);
    setDescargandoId(resultado.id);
    try {
      const { contenido, nombre } = await descargarReporte(resultado.caso_id, resultado.id);
      const url = URL.createObjectURL(contenido);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setErrorDescarga(true);
    } finally {
      setDescargandoId(null);
    }
  }

  return { descargandoId, errorDescarga, descargar };
}
