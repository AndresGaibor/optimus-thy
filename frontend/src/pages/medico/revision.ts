/** Estado de revisión médica de una inferencia; lo aporta el listado autorizado. */
export type EstadoRevision = 'revisado' | 'pendiente' | 'sin_verificar';

export interface ResultadoRevisable {
  revisada: boolean;
}

/** Una inferencia sin decisión registrada está pendiente, nunca «sin verificar». */
export function estadoRevision(resultado: ResultadoRevisable): EstadoRevision {
  return resultado.revisada ? 'revisado' : 'pendiente';
}
