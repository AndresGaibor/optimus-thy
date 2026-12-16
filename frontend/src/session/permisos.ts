/** Permiso efectivo para registrar conclusiones médicas. */
export const PERMISO_ESCRIBIR_CONCLUSION = 'inferencia.ejecutar';

/**
 * Criterio fail-closed: sin sesión o sin el permiso explícito, la conclusión es de solo lectura.
 */
export function puedeEscribirConclusion(permisos: readonly string[] | null | undefined): boolean {
  return Array.isArray(permisos) && permisos.includes(PERMISO_ESCRIBIR_CONCLUSION);
}
