import type { CasoAnonimizado, Dataset, DatasetResumen } from '../../../api/datasets';
import type { BadgeTone } from '../../../design-system/tones';

export const SIN_DATO = '—';

/** Huella abreviada: la completa no se publica en la interfaz. */
export function huellaCorta(huella: string): string {
  return huella.length > 16 ? `${huella.slice(0, 16)}…` : huella;
}

/** Valor de texto o guion cuando el dataset no publica el campo. */
export function texto(valor: string | null): string {
  return valor ?? SIN_DATO;
}

/** Medida seudonimizada con su unidad, o guion cuando no aplica. */
export function medida(valor: number | null, unidad: string | null): string {
  if (valor === null) return SIN_DATO;
  return unidad ? `${valor} ${unidad}` : String(valor);
}

/** Orden estable de las columnas de la tabla de filas seudonimizadas. */
export const COLUMNAS_CASO: Array<{
  clave: keyof CasoAnonimizado;
  titulo: string;
}> = [
  { clave: 'sujeto', titulo: 'Sujeto' },
  { clave: 'edad_rango', titulo: 'Edad' },
  { clave: 'mes_caso', titulo: 'Mes del caso' },
  { clave: 'tsh', titulo: 'TSH' },
  { clave: 't3', titulo: 'T3' },
  { clave: 't4', titulo: 'T4' },
  { clave: 'tamano_nodulo_mm', titulo: 'Nódulo (mm)' },
  { clave: 'lateralidad', titulo: 'Lateralidad' },
  { clave: 'tirads', titulo: 'TI-RADS' },
  { clave: 'bethesda', titulo: 'Bethesda' },
  { clave: 'cie10', titulo: 'CIE-10' },
  { clave: 'tipo_diagnostico', titulo: 'Diagnóstico' },
  { clave: 'tipo_consulta', titulo: 'Consulta' },
];

/** Texto de una celda según el tipo de campo seudonimizado. */
export function valorCaso(fila: CasoAnonimizado, clave: keyof CasoAnonimizado): string {
  switch (clave) {
    case 'tsh':
      return medida(fila.tsh, fila.tsh_unidad);
    case 't3':
      return medida(fila.t3, fila.t3_unidad);
    case 't4':
      return medida(fila.t4, fila.t4_unidad);
    case 'tamano_nodulo_mm':
      return fila.tamano_nodulo_mm === null ? SIN_DATO : String(fila.tamano_nodulo_mm);
    default: {
      const valor = fila[clave];
      return typeof valor === 'string' ? texto(valor) : SIN_DATO;
    }
  }
}

function cadenaDe(criterios: Record<string, unknown>, claves: string[]): string | null {
  for (const clave of claves) {
    const valor = criterios[clave];
    if (typeof valor === 'string' && valor.trim()) return valor.trim();
  }
  return null;
}

function criteriosLegibles(criterios: Record<string, unknown>): string[] {
  const conocidas: Record<string, true> = {
    institucion: true,
    origen: true,
    fuente: true,
    cohorte: true,
    cohorte_nombre: true,
    periodo: true,
    variables: true,
  };
  return Object.entries(criterios)
    .filter(([clave, valor]) => !conocidas[clave] && valor !== null && valor !== '')
    .map(([clave, valor]) => `${clave}: ${String(valor)}`);
}

/** Variables con al menos un valor publicado en las filas. */
export function variablesDe(filas: CasoAnonimizado[]): string[] {
  return COLUMNAS_CASO.filter(({ clave }) =>
    filas.some((fila) => {
      const valor = fila[clave];
      return typeof valor === 'string' ? valor.trim().length > 0 : valor !== null;
    }),
  ).map(({ titulo }) => titulo);
}

export interface EstadoDataset {
  texto: string;
  tono: BadgeTone;
  detalle: string;
}

/** Estado derivado de los mínimos de publicación; no inventa un campo del contrato. */
export function estadoDe(dataset: DatasetResumen): EstadoDataset {
  if (dataset.total_casos === 0) {
    return {
      texto: 'Sin filas',
      tono: 'neutral',
      detalle: 'El conjunto no publica filas seudonimizadas.',
    };
  }
  if (dataset.total_casos < dataset.k || dataset.k_efectivo < dataset.k) {
    return {
      texto: 'Revisar k',
      tono: 'warning',
      detalle: `El mínimo declarado es k = ${dataset.k} y el efectivo es ${dataset.k_efectivo}.`,
    };
  }
  return {
    texto: 'Publicado',
    tono: 'success',
    detalle: `Cumple k = ${dataset.k}; k efectivo = ${dataset.k_efectivo}.`,
  };
}

export interface MetadatosDataset {
  origen: string;
  cohorte: string;
  periodo: string;
  criterios: string[];
  variables: string[] | null;
  estado: EstadoDataset;
}

/** Metadatos legibles a partir de los criterios agregados del dataset. */
export function metadatosDe(dataset: DatasetResumen): MetadatosDataset {
  const variablesCriterio = dataset.criterios.variables;
  const variables = Array.isArray(variablesCriterio)
    ? variablesCriterio.filter((valor): valor is string => typeof valor === 'string')
    : null;
  return {
    origen: cadenaDe(dataset.criterios, ['institucion', 'origen', 'fuente']) ?? 'No declarado',
    cohorte: cadenaDe(dataset.criterios, ['cohorte', 'cohorte_nombre']) ?? 'No vinculada',
    periodo: cadenaDe(dataset.criterios, ['periodo']) ?? SIN_DATO,
    criterios: criteriosLegibles(dataset.criterios),
    variables,
    estado: estadoDe(dataset),
  };
}

/** Resumen de un dataset ya abierto, con variables deducidas de sus filas. */
export function metadatosDetalle(dataset: Dataset): MetadatosDataset {
  const metadatos = metadatosDe(dataset);
  return { ...metadatos, variables: metadatos.variables ?? variablesDe(dataset.items) };
}
