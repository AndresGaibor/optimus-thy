import type { DecisionRegistrada } from '../../../api/decisiones';

export type CategoriaConclusion = 'acepta' | 'corrige' | 'descarta';
export type Paso = 'consulta' | 'formulario' | 'confirmacion' | 'lectura';

export const CATEGORIAS: Array<{ valor: CategoriaConclusion; etiqueta: string }> = [
  { valor: 'acepta', etiqueta: 'Acepto el resultado' },
  { valor: 'corrige', etiqueta: 'Corrijo el resultado' },
  { valor: 'descarta', etiqueta: 'Descarto el resultado' },
];

/** Reexporta la clasificación única para los consumidores de la conclusión. */
export type { ClasificacionResultado as ResultadoInferencia } from '../resultadosFormato';

export const NOTA_MINIMA = 10;
export const NOTA_MAXIMA = 2000;
export const FORMATO_FECHA = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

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
  nota?: string;
}

export interface ConclusionMedicaProps {
  abierta: boolean;
  onAbiertaChange: (abierta: boolean) => void;
  inferencia: InferenciaResumen;
  bloqueado?: boolean;
  contextoVerificado?: boolean;
  reintentoUsadoInicial?: boolean;
  onReintentoIncierto?: (() => void) | undefined;
  onRegistrada?: (decision: DecisionRegistrada) => void;
  decisionInicial?: DecisionRegistrada | null;
  inciertoInicial?: boolean;
  onIncierto?: (casoId: string, inferenciaId: string, incierto: boolean) => void;
}
