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
  benigno: { texto: 'IA: benigno', tono: 'neutral' },
  maligno: { texto: 'IA: maligno', tono: 'neutral' },
  sin_nodulo: { texto: 'IA: sin nódulos detectados', tono: 'neutral' },
};

/** Etiqueta explícita de la predicción global; nunca la presenta como diagnóstico. */
export function etiquetaPrediccion(codigo: string | null | undefined): string {
  return clasificarResultado(codigo).texto;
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

const FECHA_RESULTADO = new Intl.DateTimeFormat('es-EC', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'America/Guayaquil',
});
const HORA_RESULTADO = new Intl.DateTimeFormat('es-EC', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Guayaquil',
});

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
    fecha: FECHA_RESULTADO.format(fecha),
    hora: HORA_RESULTADO.format(fecha),
    completa: `${FECHA_RESULTADO.format(fecha)}, ${HORA_RESULTADO.format(fecha)}`,
    valida: true,
  };
}

/** Fecha y hora en una línea, con la misma protección frente a fechas inválidas. */
export function formatearFechaHora(valor: string | null | undefined): string {
  return partesFechaHora(valor).completa;
}
/** Fecha civil actual en la zona institucional, YYYY-MM-DD. */
export function fechaCivilInstitucional(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ahora);
  const valores = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
}

/** Rango inclusivo de fechas civiles en zona institucional. */
export function rangoPeriodo(
  dias: 7 | 30,
  hoy = fechaCivilInstitucional(),
): {
  desde: string;
  hasta: string;
} {
  const fin = new Date(`${hoy}T12:00:00Z`);
  fin.setUTCDate(fin.getUTCDate() - dias + 1);
  return { desde: fin.toISOString().slice(0, 10), hasta: hoy };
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
