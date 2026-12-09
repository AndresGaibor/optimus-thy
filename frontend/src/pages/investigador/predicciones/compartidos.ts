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
  benigno: { texto: 'Benigno', tono: 'neutral' },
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

export function etiquetaDiferencia(diferencia: string, decision?: string): Etiqueta {
  if (decision === 'descarta') return { texto: 'Descartada', tono: 'neutral' };
  return DIFERENCIAS[diferencia] ?? { texto: diferencia, tono: 'neutral' };
}

/** Lectura breve de la diferencia, para el panel de detalle. */
export function descripcionDiferencia(diferencia: string, decision?: string): string {
  if (decision === 'descarta') {
    return 'El médico descartó la predicción; no establece una clase diagnóstica alternativa.';
  }
  switch (diferencia) {
    case 'coincide':
      return 'La referencia registrada acepta la predicción del modelo.';
    case 'difiere':
      return 'La decisión registrada difiere de la predicción del modelo.';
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
