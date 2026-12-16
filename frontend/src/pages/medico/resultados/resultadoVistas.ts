import type { ImagenCaso } from '../../../api/imagenes';
import type { NoduloInferencia } from '../../../api/resultados';
import { ETIQUETAS, urlDe, type TipoArtefacto } from './resultadoArtefactosTipos';

export const ORDEN_VISTAS: TipoArtefacto[] = ['original', 'hallazgos', 'superposicion'];

/** Superposición es la vista clínica por defecto; Original es la alternativa. */
export function vistaPorDefecto(disponibles: TipoArtefacto[]): TipoArtefacto {
  return disponibles.includes('original') && disponibles.includes('superposicion')
    ? 'superposicion'
    : 'original';
}

export const MOTIVO_SIN_GEOMETRIA = 'No se puede verificar la ubicación de las marcas del modelo.';
export const MOTIVO_SIN_ARCHIVO = 'No hay un archivo disponible para este análisis.';
export const MOTIVO_SIN_ORIGINAL = 'La imagen original no está disponible para este análisis.';
export const MOTIVO_TRANSICION =
  'La vista seleccionada ya no está disponible. Se muestra la imagen original.';

export type MotivoErrorImagen = 'carga' | 'permiso' | 'ausente';

/** Distingue permiso o enlace expirado, recurso ausente y fallo genérico de carga. */
export async function clasificarErrorImagen(urlFallida: string): Promise<MotivoErrorImagen> {
  try {
    const respuesta = await fetch(urlFallida, { method: 'HEAD', credentials: 'include' });
    if (respuesta.status === 401 || respuesta.status === 403) return 'permiso';
    if (respuesta.status === 404 || respuesta.status === 410) return 'ausente';
  } catch {
    // Red caída o recurso inalcanzable: fallo genérico de carga.
  }
  return 'carga';
}

/** Disponibilidad efectiva de cada representación sin suponer artefactos ausentes. */
export function vistaDisponible(
  tipo: TipoArtefacto,
  imagen: ImagenCaso | undefined,
  nodulo: NoduloInferencia | null,
  hayCajas: boolean,
): boolean {
  if (tipo === 'original') return Boolean(imagen?.url);
  if (tipo === 'hallazgos') return Boolean(imagen?.url) && hayCajas;
  return urlDe(tipo, imagen, nodulo) !== null;
}

/** Motivo breve y preciso cuando una vista no está disponible; `null` si está disponible. */
export function motivoAusencia(
  tipo: TipoArtefacto,
  imagen: ImagenCaso | undefined,
  nodulo: NoduloInferencia | null,
  hayCajas: boolean,
): string | null {
  if (vistaDisponible(tipo, imagen, nodulo, hayCajas)) return null;
  if (tipo === 'original') return MOTIVO_SIN_ARCHIVO;
  if (tipo === 'hallazgos') return imagen?.url ? MOTIVO_SIN_GEOMETRIA : MOTIVO_SIN_ARCHIVO;
  return MOTIVO_SIN_ARCHIVO;
}

export function disponibilidadDeVistas(
  imagen: ImagenCaso | undefined,
  nodulo: NoduloInferencia | null,
  hayCajas: boolean,
): { disponibles: TipoArtefacto[]; motivos: Partial<Record<TipoArtefacto, string>> } {
  const disponibles: TipoArtefacto[] = [];
  const motivos: Partial<Record<TipoArtefacto, string>> = {};
  for (const tipo of ORDEN_VISTAS) {
    const motivo = motivoAusencia(tipo, imagen, nodulo, hayCajas);
    if (motivo === null) disponibles.push(tipo);
    else motivos[tipo] = motivo;
  }
  return { disponibles, motivos };
}

export function etiquetaRecurso(tipo: TipoArtefacto, nodulo: NoduloInferencia | null): string {
  if (tipo === 'original') return 'Ecografía original';
  if (tipo === 'hallazgos') return 'Ecografía original con hallazgos de IA';
  if (tipo === 'superposicion') return 'Superposición generada por el modelo';
  const indice = nodulo?.indice;
  const base = ETIQUETAS[tipo];
  return indice !== undefined ? `${base} del nódulo ${indice}` : base;
}

export function textoPieVista(tipo: TipoArtefacto, nodulo: NoduloInferencia | null): string {
  if (tipo === 'original') return 'Imagen original; sin marcas añadidas por este visor.';
  if (tipo === 'hallazgos')
    return 'Marcas del modelo; su ubicación no ha sido validada clínicamente.';
  if (tipo === 'superposicion')
    return 'Las marcas forman parte de esta imagen generada por el modelo.';
  const indice = nodulo?.indice;
  if (tipo === 'mascara') {
    return indice !== undefined ? `Máscara del nódulo ${indice}.` : 'Máscara del modelo.';
  }
  return indice !== undefined ? `Contorno del nódulo ${indice}.` : 'Contorno del modelo.';
}
