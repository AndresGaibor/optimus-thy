import type { DecisionRegistrada, ResultadoCorreccion } from '../../../api/decisiones';

export type CategoriaConclusion = 'acepta' | 'corrige' | 'descarta';
export type Paso = 'consulta' | 'formulario' | 'confirmacion' | 'lectura';
export type { ResultadoCorreccion };

export const CATEGORIAS: Array<{ valor: CategoriaConclusion; etiqueta: string }> = [
  { valor: 'acepta', etiqueta: 'Estoy de acuerdo con la clasificación' },
  { valor: 'corrige', etiqueta: 'Corrijo la clasificación' },
  { valor: 'descarta', etiqueta: 'Descarto este resultado' },
];

export const RESULTADOS_CORREGIDOS: Array<{ valor: ResultadoCorreccion; etiqueta: string }> = [
  { valor: 'benigno', etiqueta: 'Benigno' },
  { valor: 'maligno', etiqueta: 'Maligno' },
  { valor: 'sin_nodulo', etiqueta: 'Sin nódulo detectado' },
];

const ETIQUETAS_ROL: Record<string, string> = {
  doctor: 'Médico',
  medico: 'Médico',
  medica: 'Médica',
  admin: 'Administrador',
  administrador: 'Administrador',
  researcher: 'Investigador',
};

/** Humaniza roles internos conocidos sin inventar etiqueta para roles futuros. */
export function etiquetaRol(rol: string | null | undefined): string {
  const codigo = rol?.trim();
  if (!codigo) return 'Sin rol registrado';
  return ETIQUETAS_ROL[codigo] ?? codigo;
}

export function etiquetaDecision(decision: string): string {
  return CATEGORIAS.find((opcion) => opcion.valor === decision)?.etiqueta ?? decision;
}

export function etiquetaResultadoCorregido(valor: string | null | undefined): string {
  if (!valor) return 'No aplica';
  return RESULTADOS_CORREGIDOS.find((opcion) => opcion.valor === valor)?.etiqueta ?? valor;
}

/** Resume la decisión sobre la salida de IA sin convertirla en diagnóstico. */
export function textoDecisionResultado(decision: string): string {
  return `Decisión sobre el resultado de IA: ${etiquetaDecision(decision)}`;
}

/** Reexporta la clasificación única para los consumidores de la conclusión. */
export type { ClasificacionResultado as ResultadoInferencia } from '../resultadosFormato';

export const NOTA_MINIMA = 10;
export const NOTA_MAXIMA = 2000;
export const FORMATO_FECHA = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Referencias clínicas legibles para verificar el contexto antes de escribir. */
export interface ContextoClinicoConclusion {
  pacienteCodigo?: string | null | undefined;
  casoCodigo?: string | null | undefined;
  imagenReferencia?: string | null | undefined;
  inferenciaReferencia?: string | null | undefined;
}

/** Datos de la inferencia que la conclusión toma solo como referencia. */
export interface InferenciaResumen {
  id: string;
  caso_id: string;
  imagen_id?: string;
  resultado: string;
  confianza: number | null;
  creado_en: string;
  modelo: { nombre: string; version: string };
}

export interface Errores {
  categoria?: string;
  resultadoCorregido?: string;
  nota?: string;
}

export interface ConclusionMedicaProps {
  abierta: boolean;
  onAbiertaChange: (abierta: boolean) => void;
  inferencia: InferenciaResumen;
  /** Identidad de la sesión para no atribuir una conclusión ajena reconciliada. */
  usuarioId?: string | null | undefined;
  bloqueado?: boolean;
  contextoVerificado?: boolean;
  contextoClinico?: ContextoClinicoConclusion | undefined;
  /** Permite lectura autorizada sin habilitar escritura. */
  puedeEscribir?: boolean;
  reintentoUsadoInicial?: boolean;
  onReintentoIncierto?: (() => void) | undefined;
  onRegistrada?: (decision: DecisionRegistrada) => void;
  decisionInicial?: DecisionRegistrada | null;
  inciertoInicial?: boolean;
  onIncierto?: (casoId: string, inferenciaId: string, incierto: boolean) => void;
}
