import type { ImagenCaso } from '../../../api/imagenes';

interface IniciarAnalisisArgs {
  seleccionada: ImagenCaso | null;
  puedeAnalizar: boolean;
  bloqueado: boolean;
  resultadosSinVerificar: boolean;
  historial: Array<{ id: string }>;
  setHistorialId: (id: string | null) => void;
  setUltimoIntento: (intento: { imagenId: string; resultadosPrevios: string[] }) => void;
  analizar: (imagen: ImagenCaso) => Promise<unknown>;
}

export function useIniciarAnalisisCaso({
  seleccionada,
  puedeAnalizar,
  bloqueado,
  resultadosSinVerificar,
  historial,
  setHistorialId,
  setUltimoIntento,
  analizar,
}: IniciarAnalisisArgs) {
  return () => {
    if (!seleccionada || !puedeAnalizar || bloqueado || resultadosSinVerificar) return;
    setHistorialId(null);
    setUltimoIntento({
      imagenId: seleccionada.id,
      resultadosPrevios: historial.map((fila) => fila.id),
    });
    void analizar(seleccionada);
  };
}
