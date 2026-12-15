import type { Inferencia, NoduloInferencia } from '../../../api/resultados';
import { formatearNumero } from '../resultadosFormato';
import { cajaEnImagen } from './resultadoArtefactosTipos';

export function texto(valor: unknown): string {
  return valor === null || valor === undefined || valor === '' ? 'No disponible' : String(valor);
}

export function cajaDe(nodulo: NoduloInferencia): string {
  const { x, y, w, h } = nodulo.caja;
  return `x ${texto(x)} px · y ${texto(y)} px · ancho ${texto(w)} px · alto ${texto(h)} px`;
}

export function regionDe(nodulo: NoduloInferencia): string {
  const region = nodulo.region_analizada;
  if (!region) return 'No disponible';
  const { xmin, ymin, xmax, ymax } = region;
  if (
    typeof xmin !== 'number' ||
    typeof ymin !== 'number' ||
    typeof xmax !== 'number' ||
    typeof ymax !== 'number'
  ) {
    return 'No disponible';
  }
  const ancho = xmax - xmin;
  const alto = ymax - ymin;
  return `${formatearNumero(ancho)} × ${formatearNumero(alto)} px desde (${formatearNumero(xmin)}, ${formatearNumero(ymin)})`;
}

export const ETIQUETAS_UMBRAL: Record<string, string> = { max_nodulos: 'Máximo de nódulos' };

export function recursosDetalle(
  inferencia: Inferencia,
  nodulo: NoduloInferencia | null,
  recursoOriginalDisponible: boolean | undefined,
): Array<{ nombre: string; disponible: boolean }> {
  const dimensionesValidas =
    typeof inferencia.ancho === 'number' &&
    inferencia.ancho > 0 &&
    typeof inferencia.alto === 'number' &&
    inferencia.alto > 0;
  const cajasVerificables =
    dimensionesValidas &&
    (nodulo
      ? cajaEnImagen(nodulo, inferencia.ancho ?? 0, inferencia.alto ?? 0)
      : inferencia.nodulos.some((item) =>
          cajaEnImagen(item, inferencia.ancho ?? 0, inferencia.alto ?? 0),
        ));
  return [
    ...(recursoOriginalDisponible !== undefined
      ? [{ nombre: 'Original', disponible: recursoOriginalDisponible }]
      : []),
    {
      nombre: 'Hallazgos de IA',
      disponible: (recursoOriginalDisponible ?? true) && cajasVerificables,
    },
    {
      nombre: 'Superposición',
      disponible: Boolean(nodulo?.artefactos.superposicion_url),
    },
    { nombre: 'Máscara', disponible: Boolean(nodulo?.artefactos.mascara_url) },
    { nombre: 'Contorno', disponible: Boolean(nodulo?.artefactos.mgac_url) },
    { nombre: 'XML del nódulo', disponible: Boolean(nodulo?.artefactos.xml_url) },
  ];
}
