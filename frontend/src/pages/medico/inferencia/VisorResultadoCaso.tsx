import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { ResultadoArtefactos } from '../resultados/ResultadoArtefactos';

interface VisorResultadoCasoProps {
  resultado: Inferencia;
  imagen: ImagenCaso;
  nodulo: NoduloInferencia | null;
  onSeleccionarIndice: (indice: number) => void;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes: () => Promise<void>;
  identificacionEcografia: { indice: number; total: number } | undefined;
  onNavegarImagen: (direccion: -1 | 1) => void;
}

export function VisorResultadoCaso({
  resultado,
  imagen,
  nodulo,
  onSeleccionarIndice,
  onRefrescar,
  onRefrescarImagenes,
  identificacionEcografia,
  onNavegarImagen,
}: VisorResultadoCasoProps) {
  return (
    <ResultadoArtefactos
      key={resultado.id}
      inferencia={resultado}
      imagen={imagen}
      nodulo={nodulo}
      nodulos={resultado.nodulos}
      indiceSeleccionado={nodulo?.indice ?? null}
      onSeleccionarIndice={onSeleccionarIndice}
      onRefrescar={onRefrescar}
      onRefrescarImagenes={onRefrescarImagenes}
      identificacionEcografia={identificacionEcografia}
      onNavegarImagen={onNavegarImagen}
    />
  );
}
