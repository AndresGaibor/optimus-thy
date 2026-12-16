import type { ImagenCaso } from '../../../api/imagenes';
import type { Inferencia, NoduloInferencia } from '../../../api/resultados';

export type TipoArtefacto = 'original' | 'hallazgos' | 'superposicion' | 'mascara' | 'mgac';

/** Etiquetas clínicas cortas; los detalles técnicos viven en la disponibilidad y la ayuda. */
export const ETIQUETAS: Record<TipoArtefacto, string> = {
  original: 'Original',
  hallazgos: 'Hallazgos de IA',
  superposicion: 'Superposición',
  mascara: 'Máscara',
  mgac: 'Contorno',
};

/** URL firmada del recurso; `null` cuando esa representación no existe. */
export function urlDe(
  tipo: TipoArtefacto,
  imagen: ImagenCaso | undefined,
  nodulo: NoduloInferencia | null,
): string | null {
  if (tipo === 'original' || tipo === 'hallazgos') return imagen?.url ?? null;
  if (!nodulo?.artefactos) return null;
  if (tipo === 'superposicion') return nodulo.artefactos.superposicion_url ?? null;
  if (tipo === 'mascara') return nodulo.artefactos.mascara_url ?? null;
  return nodulo.artefactos.mgac_url ?? null;
}

/** Caja real del modelo, con dimensiones positivas y números finitos. */
export function cajaValida(nodulo: NoduloInferencia): boolean {
  if (!nodulo.caja) return false;
  const { x, y, w, h } = nodulo.caja;
  return (
    typeof x === 'number' &&
    typeof y === 'number' &&
    typeof w === 'number' &&
    typeof h === 'number' &&
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Number.isFinite(w) &&
    Number.isFinite(h) &&
    x >= 0 &&
    y >= 0 &&
    w > 0 &&
    h > 0
  );
}

/** No se superponen coordenadas fuera de la geometría conocida. */
export function cajaEnImagen(nodulo: NoduloInferencia, ancho: number, alto: number): boolean {
  if (!nodulo.caja) return false;
  const { x, y, w, h } = nodulo.caja;
  return (
    Number.isFinite(ancho) &&
    Number.isFinite(alto) &&
    ancho > 0 &&
    alto > 0 &&
    cajaValida(nodulo) &&
    (x ?? 0) + (w ?? 0) <= ancho &&
    (y ?? 0) + (h ?? 0) <= alto
  );
}

export interface ResultadoArtefactosProps {
  inferencia: Inferencia;
  imagen?: ImagenCaso | undefined;
  nodulo: NoduloInferencia | null;
  /** Todos los nódulos, para dibujar las cajas reales del modelo. */
  nodulos?: NoduloInferencia[];
  indiceSeleccionado?: number | null;
  onSeleccionarIndice?: (indice: number) => void;
  onRefrescar: () => Promise<void>;
  onRefrescarImagenes?: (() => Promise<void>) | undefined;
  identificacionEcografia?: { indice: number; total: number } | undefined;
  onNavegarImagen?: ((direccion: -1 | 1) => void) | undefined;
}
