export function focosIguales(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((foco) => b.includes(foco));
}

export function categoriaDePuntaje(puntaje: number): string {
  if (puntaje <= 1) return 'TR1';
  if (puntaje === 2) return 'TR2';
  if (puntaje === 3) return 'TR3';
  if (puntaje <= 6) return 'TR4';
  return 'TR5';
}
