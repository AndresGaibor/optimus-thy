/** Fechas locales en formato ISO corto, sin convertir a UTC. */
export function fechaLocalIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Periodo inclusivo de los últimos días, contando hoy. */
export function rangoUltimosDias(dias = 7): { desde: string; hasta: string } {
  const hasta = new Date();
  const desde = new Date(hasta);
  desde.setDate(desde.getDate() - (dias - 1));
  return { desde: fechaLocalIso(desde), hasta: fechaLocalIso(hasta) };
}

export interface FiltrosEnlaceAuditoria {
  accion?: string;
  recurso?: string;
  usuario?: string;
  desde?: string;
  hasta?: string;
}

/** Enlace a la bitácora con los filtros iniciales en la URL. */
export function urlAuditoria(filtros: FiltrosEnlaceAuditoria = {}): string {
  const parametros = new URLSearchParams();
  for (const clave of ['accion', 'recurso', 'usuario', 'desde', 'hasta'] as const) {
    const valor = filtros[clave];
    if (valor) parametros.set(clave, valor);
  }
  const consulta = parametros.toString();
  return `/administrador/auditoria${consulta ? `?${consulta}` : ''}`;
}
