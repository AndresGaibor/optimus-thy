import type { BadgeTone } from '../../../design-system/tones';
import type { PrediccionAuditada } from '../../../api/predicciones';

export interface FiltrosPredicciones {
  desde: string;
  hasta: string;
  resultado: string;
  decision: string;
  caso: string;
  modelo: string;
}

export const FILTROS_VACIOS: FiltrosPredicciones = {
  desde: '',
  hasta: '',
  resultado: '',
  decision: '',
  caso: '',
  modelo: '',
};

export const SIN_DATO = '—';

interface Etiqueta {
  texto: string;
  tono: BadgeTone;
}

export const RESULTADOS: Record<string, Etiqueta> = {
  benigno: { texto: 'Benigno', tono: 'success' },
  maligno: { texto: 'Maligno', tono: 'danger' },
  sin_nodulo: { texto: 'Sin nódulos', tono: 'neutral' },
};

export const DECISIONES: Record<string, string> = {
  acepta: 'Acepta el resultado',
  corrige: 'Corrige el resultado',
  descarta: 'Descarta el resultado',
};

export const DIFERENCIAS: Record<string, Etiqueta> = {
  coincide: { texto: 'Coincide', tono: 'success' },
  difiere: { texto: 'Difiere', tono: 'warning' },
  pendiente: { texto: 'Pendiente', tono: 'neutral' },
};

export function etiquetaResultado(resultado: string): Etiqueta {
  return RESULTADOS[resultado] ?? { texto: resultado, tono: 'neutral' };
}

export function etiquetaDiferencia(diferencia: string): Etiqueta {
  return DIFERENCIAS[diferencia] ?? { texto: diferencia, tono: 'neutral' };
}

/** Lectura breve de la diferencia, para el panel de detalle. */
export function descripcionDiferencia(diferencia: string): string {
  switch (diferencia) {
    case 'coincide':
      return 'La referencia registrada acepta la predicción del modelo.';
    case 'difiere':
      return 'La referencia registrada corrige o descarta la predicción del modelo.';
    case 'pendiente':
      return 'Todavía no hay una decisión médica registrada para esta predicción.';
    default:
      return 'La diferencia se calcula a partir de la referencia registrada.';
  }
}

export function referenciaDe(prediccion: PrediccionAuditada): string {
  if (!prediccion.referencia_clinica) return 'Sin referencia';
  return (
    DECISIONES[prediccion.referencia_clinica.decision] ?? prediccion.referencia_clinica.decision
  );
}

/** Rol legible de quien lanzó la inferencia; el id completo queda en el título de la celda. */
const ROLES_LANZADOR: Record<string, string> = {
  doctor: 'Médico',
  researcher: 'Investigador',
  admin: 'Administrador',
};

export function lanzadorDe(prediccion: PrediccionAuditada): string {
  if (!prediccion.lanzado_por) return SIN_DATO;
  const rol = prediccion.lanzado_por.rol;
  return rol ? (ROLES_LANZADOR[rol] ?? rol) : 'Sin rol';
}

/** Huella completa en el título; en la celda basta el prefijo para comparar. */
export function huellaCorta(hash: string): string {
  return hash.length > 16 ? `${hash.slice(0, 16)}…` : hash;
}

/** Cadenas que se envían al servidor, sin las claves vacías. */
export function consultaDe(filtros: FiltrosPredicciones) {
  return {
    ...(filtros.desde ? { desde: filtros.desde } : {}),
    ...(filtros.hasta ? { hasta: filtros.hasta } : {}),
    ...(filtros.resultado ? { resultado: filtros.resultado } : {}),
    ...(filtros.decision ? { decision: filtros.decision } : {}),
    ...(filtros.caso ? { caso: filtros.caso } : {}),
    ...(filtros.modelo ? { modelo: filtros.modelo } : {}),
  };
}
