/**
 * Fechas civiles, semanas y cifras derivadas del tablero.
 *
 * Las fechas `AAAA-MM-DD` son días civiles de la institución: se formatean sobre
 * UTC (mediodía) para que ninguna zona del navegador desplace el día. Los instantes
 * se formatean siempre en la zona que informa el backend, no en la del navegador.
 */
import type { ActividadTablero } from '../../api/tablero';

export interface FechaCivil {
  anio: number;
  mes: number;
  dia: number;
}

const PARTES = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseFechaCivil(valor: string): FechaCivil | null {
  const partes = PARTES.exec(valor);
  if (!partes) return null;
  const civil = { anio: Number(partes[1]), mes: Number(partes[2]), dia: Number(partes[3]) };
  const fecha = new Date(Date.UTC(civil.anio, civil.mes - 1, civil.dia, 12));
  const coincide =
    fecha.getUTCFullYear() === civil.anio &&
    fecha.getUTCMonth() === civil.mes - 1 &&
    fecha.getUTCDate() === civil.dia;
  return coincide ? civil : null;
}

function mediodiaUtc(civil: FechaCivil): Date {
  return new Date(Date.UTC(civil.anio, civil.mes - 1, civil.dia, 12));
}

function formatoCivil(opciones: Intl.DateTimeFormatOptions): (valor: string) => string {
  const formato = new Intl.DateTimeFormat('es-EC', { ...opciones, timeZone: 'UTC' });
  return (valor) => {
    const civil = parseFechaCivil(valor);
    return civil ? formato.format(mediodiaUtc(civil)) : valor;
  };
}

const DIA_SEMANA_CORTO = formatoCivil({ weekday: 'short', day: 'numeric' });
const DIA_MES_CORTO = formatoCivil({ day: 'numeric', month: 'short' });
/** `miércoles 9 de diciembre de 2026`. */
export const diaCompleto = formatoCivil({
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const DIA_MES_ANIO = formatoCivil({ day: 'numeric', month: 'short', year: 'numeric' });

/** `mié 9` en 7 días, `9 dic` en rangos más largos. */
export function etiquetaDia(fecha: string, dias: number): string {
  return dias <= 7 ? DIA_SEMANA_CORTO(fecha) : DIA_MES_CORTO(fecha);
}

/** `9–15 dic 2026`, `28 nov – 4 dic 2026` o `3 oct 2026 – 3 ene 2027`. */
export function rangoCivil(desde: string, hasta: string): string {
  const a = parseFechaCivil(desde);
  const b = parseFechaCivil(hasta);
  if (!a || !b) return `${desde} – ${hasta}`;
  if (a.anio !== b.anio) return `${DIA_MES_ANIO(desde)} – ${DIA_MES_ANIO(hasta)}`;
  if (a.mes !== b.mes) return `${DIA_MES_CORTO(desde)} – ${DIA_MES_ANIO(hasta)}`;
  if (a.dia === b.dia) return DIA_MES_ANIO(hasta);
  return `${a.dia}–${DIA_MES_CORTO(hasta)} ${b.anio}`;
}

/** `15 dic, 02:32` en la zona indicada; `null` si el instante es inválido. */
export function instanteEnZona(valor: string | null | undefined, zona: string): string | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  const formato = new Intl.DateTimeFormat('es-EC', {
    timeZone: zona,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return formato.format(fecha);
}

export interface SemanaCalendario {
  /** Primer día del rango real de la semana (puede ser posterior al lunes). */
  desde: string;
  /** Último día del rango real (puede ser anterior al domingo). */
  hasta: string;
  total: number;
  dias: number;
  parcial: boolean;
}

function diaDeSemanaLunes(civil: FechaCivil): number {
  // getUTCDay: 0 = domingo; se desplaza para que el lunes sea 0.
  return (mediodiaUtc(civil).getUTCDay() + 6) % 7;
}

/**
 * Agrupa la serie diaria en semanas calendario lunes–domingo recortadas al rango:
 * la primera y la última pueden ser parciales y la suma de semanas es la suma diaria.
 */
export function agruparSemanas(diaria: ActividadTablero['actividad_diaria']): SemanaCalendario[] {
  const semanas: SemanaCalendario[] = [];
  let actual: SemanaCalendario | null = null;
  for (const fila of diaria) {
    const civil = parseFechaCivil(fila.fecha);
    if (!civil) continue;
    const inicioSemana = diaDeSemanaLunes(civil) === 0;
    if (!actual || inicioSemana) {
      actual = { desde: fila.fecha, hasta: fila.fecha, total: 0, dias: 0, parcial: false };
      semanas.push(actual);
    }
    actual.hasta = fila.fecha;
    actual.total += fila.total;
    actual.dias += 1;
  }
  return semanas.map((semana, indice) => {
    const primera = indice === 0;
    const ultima = indice === semanas.length - 1;
    const civilDesde = parseFechaCivil(semana.desde);
    const civilHasta = parseFechaCivil(semana.hasta);
    const comienzaLunes = civilDesde ? diaDeSemanaLunes(civilDesde) === 0 : true;
    const terminaDomingo = civilHasta ? diaDeSemanaLunes(civilHasta) === 6 : true;
    return { ...semana, parcial: (primera && !comienzaLunes) || (ultima && !terminaDomingo) };
  });
}

/** `7–13 dic` o `30 nov – 6 dic`: etiqueta corta de una semana del eje. */
export function etiquetaSemana(semana: Pick<SemanaCalendario, 'desde' | 'hasta'>): string {
  const a = parseFechaCivil(semana.desde);
  const b = parseFechaCivil(semana.hasta);
  if (!a || !b) return semana.desde;
  if (semana.desde === semana.hasta) return DIA_MES_CORTO(semana.hasta);
  if (a.mes === b.mes && a.anio === b.anio) return `${a.dia}–${DIA_MES_CORTO(semana.hasta)}`;
  return `${DIA_MES_CORTO(semana.desde)} – ${DIA_MES_CORTO(semana.hasta)}`;
}

const ENTERO = new Intl.NumberFormat('es-EC');
const UN_DECIMAL = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 });

export function formatearEntero(valor: number): string {
  return ENTERO.format(valor);
}

/** Promedio con a lo sumo un decimal y coma decimal. */
export function formatearPromedio(valor: number): string {
  return UN_DECIMAL.format(valor);
}

/** `45,2 %`; los valores positivos menores de 0,1 se muestran como `<0,1 %`. */
export function formatearPorcentaje(parte: number, total: number): string {
  if (total <= 0) return '0 %';
  const porcentaje = (parte / total) * 100;
  if (porcentaje > 0 && porcentaje < 0.1) return '<0,1 %';
  return `${UN_DECIMAL.format(porcentaje)} %`;
}

export function maximoDiario(diaria: ActividadTablero['actividad_diaria']): number {
  return diaria.reduce((maximo, fila) => Math.max(maximo, fila.total), 0);
}
