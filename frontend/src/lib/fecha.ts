/**
 * Formato único de fechas y horas de la aplicación.
 *
 * Todo se muestra en la hora local del navegador (Ecuador, UTC-5); nunca en UTC.
 * Cada función devuelve `null` cuando el valor no es una fecha válida para que
 * cada pantalla elija su texto de reemplazo.
 */
export type ValorFecha = string | number | Date | null | undefined;

const FECHA = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
const HORA = new Intl.DateTimeFormat('es-EC', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const FECHA_LARGA = new Intl.DateTimeFormat('es-EC', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function aFecha(valor: ValorFecha): Date | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** `10 may 2026`. */
export function fechaCorta(valor: ValorFecha): string | null {
  const fecha = aFecha(valor);
  return fecha ? FECHA.format(fecha) : null;
}

/** `04:05` (24 h, con cero inicial). */
export function horaCorta(valor: ValorFecha): string | null {
  const fecha = aFecha(valor);
  return fecha ? HORA.format(fecha) : null;
}

/** `10 may 2026, 04:05`. */
export function fechaHora(valor: ValorFecha): string | null {
  const fecha = aFecha(valor);
  return fecha ? `${FECHA.format(fecha)}, ${HORA.format(fecha)}` : null;
}

/** `10 de mayo de 2026`. */
export function fechaLarga(valor: ValorFecha): string | null {
  const fecha = aFecha(valor);
  return fecha ? FECHA_LARGA.format(fecha) : null;
}
