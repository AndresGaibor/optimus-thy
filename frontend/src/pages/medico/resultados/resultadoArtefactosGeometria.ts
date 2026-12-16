import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { cajaEnImagen } from './resultadoArtefactosTipos';

export function geometriaDeArtefactos(
  inferencia: Inferencia,
  imagen: ImagenCaso | undefined,
  nodulos: NoduloInferencia[],
): { ancho: number; alto: number; hayCajas: boolean } {
  const ancho = inferencia.ancho ?? 0;
  const alto = inferencia.alto ?? 0;
  const dimensionesConocidas =
    Number.isFinite(ancho) &&
    ancho > 0 &&
    Number.isFinite(alto) &&
    alto > 0 &&
    typeof imagen?.ancho === 'number' &&
    Number.isFinite(imagen.ancho) &&
    imagen.ancho > 0 &&
    typeof imagen?.alto === 'number' &&
    Number.isFinite(imagen.alto) &&
    imagen.alto > 0;
  const geometriaCompatible =
    dimensionesConocidas && ancho === imagen?.ancho && alto === imagen?.alto;
  return {
    ancho,
    alto,
    hayCajas: geometriaCompatible && nodulos.some((item) => cajaEnImagen(item, ancho, alto)),
  };
}
