/** Fecha y hora legible de la ficha; conserva el valor original si no es una fecha válida. */
export function finDeFicha(valor: string): string {
  try {
    return new Intl.DateTimeFormat('es-EC', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}
