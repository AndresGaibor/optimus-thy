import { fechaCorta, fechaHora, horaCorta } from '../../lib/fecha';

/** Clasificación textual y semántica de una salida clínica del modelo. */
export interface ClasificacionResultado {
  /** Valor original recibido del contrato; se conserva para trazabilidad. */
  codigo: string | null;
  texto: string;
  tono: 'success' | 'danger' | 'neutral';
}

/**
 * Correspondencia única de las pantallas médicas.
 *
 * Benigno no usa éxito: el tono de una salida del modelo no afirma acierto clínico.
 * Una clase desconocida se informa como Sin clasificar, nunca como normal.
 */
const CLASIFICACIONES: Record<string, Omit<ClasificacionResultado, 'codigo'>> = {
  benigno: { texto: 'Benigno', tono: 'neutral' },
  maligno: { texto: 'Maligno', tono: 'danger' },
  sin_nodulo: { texto: 'Sin nódulos', tono: 'neutral' },
};

/** Etiqueta explícita de la predicción global; nunca la presenta como diagnóstico. */
export function etiquetaPrediccion(codigo: string | null | undefined): string {
  const clasificacion = clasificarResultado(codigo);
  if (codigo === 'sin_nodulo') return 'Sin nódulos detectados';
  if (codigo === 'maligno' || codigo === 'benigno') {
    return `Predicción: ${clasificacion.texto.toLowerCase()}`;
  }
  return clasificacion.texto;
}

export const SIN_CLASIFICAR: ClasificacionResultado = {
  codigo: null,
  texto: 'Sin clasificar',
  tono: 'neutral',
};

/** Clase original conservada; una clase desconocida o nula se informa como Sin clasificar. */
export function clasificarResultado(codigo: string | null | undefined): ClasificacionResultado {
  if (codigo === null || codigo === undefined) return SIN_CLASIFICAR;
  const encontrada = CLASIFICACIONES[codigo];
  if (!encontrada) return { ...SIN_CLASIFICAR, codigo };
  return { ...encontrada, codigo };
}

/** Probabilidad válida: finita y dentro del rango real [0, 1]. */
export function esProbabilidadValida(valor: number | null | undefined): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 1;
}

/**
 * Máximo de los valores válidos; `null` cuando no hay ninguno.
 *
 * Los valores inválidos se ignoran, nunca se convierten en cero, y el cero real se conserva.
 */
export function probabilidadMaxima(
  valores: ReadonlyArray<number | null | undefined>,
): number | null {
  let maximo: number | null = null;
  for (const valor of valores) {
    if (!esProbabilidadValida(valor)) continue;
    if (maximo === null || valor > maximo) maximo = valor;
  }
  return maximo;
}

const PORCENTAJE = new Intl.NumberFormat('es-EC', {
  style: 'percent',
  maximumFractionDigits: 1,
});

/** Porcentaje real; los valores ausentes o inválidos no se convierten en cero. */
export function formatearProbabilidad(valor: number | null | undefined): string {
  return esProbabilidadValida(valor) ? PORCENTAJE.format(valor) : 'No disponible';
}

/** Confianza de la tabla institucional: valor real o raya cuando no existe. */
export function formatearConfianza(valor: number | null | undefined): string {
  return esProbabilidadValida(valor) ? PORCENTAJE.format(valor) : '—';
}

export interface FechaHora {
  fecha: string;
  hora: string;
  completa: string;
  valida: boolean;
}

/** Fecha y hora separadas para tablas; una fecha inválida no rompe la fila. */
export function partesFechaHora(valor: string | null | undefined): FechaHora {
  if (!valor) {
    return {
      fecha: 'Fecha no disponible',
      hora: '—',
      completa: 'Fecha no disponible',
      valida: false,
    };
  }
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) {
    return {
      fecha: 'Fecha no disponible',
      hora: '—',
      completa: 'Fecha no disponible',
      valida: false,
    };
  }
  return {
    fecha: fechaCorta(fecha) ?? 'Fecha no disponible',
    hora: horaCorta(fecha) ?? '—',
    completa: fechaHora(fecha) ?? 'Fecha no disponible',
    valida: true,
  };
}

/** Fecha y hora en una línea, con la misma protección frente a fechas inválidas. */
export function formatearFechaHora(valor: string | null | undefined): string {
  return partesFechaHora(valor).completa;
}

export function idCorto(id: string): string {
  return id.length > 8 ? id.slice(0, 8).replace(/[-_]+$/, '') : id;
}

const NUMERO = new Intl.NumberFormat('es-EC');
const SEGUNDOS = new Intl.NumberFormat('es-EC', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Número entero con separador de miles local. */
export function formatearNumero(valor: number | null | undefined): string {
  return typeof valor === 'number' && Number.isFinite(valor)
    ? NUMERO.format(valor)
    : 'No disponible';
}

/** Milisegundos como segundos locales con un decimal (`11,8 s`). */
export function formatearSegundos(milisegundos: number | null | undefined): string {
  if (typeof milisegundos !== 'number' || !Number.isFinite(milisegundos)) return 'No disponible';
  return `${SEGUNDOS.format(milisegundos / 1000)} s`;
}

export { versionMostrada as formatearVersion } from '../../lib/modelo';
