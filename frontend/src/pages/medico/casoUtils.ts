import type { Consentimiento } from '../../api/consentimientos';
import type { Inferencia } from '../../api/resultados';

export const ERROR_CASO = 'No se pudo cargar el caso. Inténtalo de nuevo.';
export const ERROR_IMAGENES = 'No se pudieron cargar las ecografías.';
export const ERROR_RESULTADOS = 'No se pudieron cargar los resultados.';
export const ERROR_CONSENTIMIENTOS = 'No se pudieron cargar los consentimientos.';

export const FINALIDADES: Record<string, string> = {
  atencion_de_salud: 'Atención de salud',
  consentimiento: 'Consentimiento informado',
  investigacion_con_anonimizacion: 'Investigación con anonimización',
};

export type EstadoConsentimiento = 'cargando' | 'sin_verificar' | 'vigente' | 'no_vigente';

/** Solo un consentimiento vigente de atención de salud habilita el análisis. */
export function hayConsentimientoAtencion(consentimientos: Consentimiento[]): boolean {
  return consentimientos.some(
    (consentimiento) => consentimiento.vigente && consentimiento.base_legal === 'atencion_de_salud',
  );
}

/** Estado visible del requisito; una consulta fallida nunca equivale a «sin consentimiento». */
export function estadoDeConsentimiento(
  error: string | null,
  cargando: boolean,
  verificados: boolean,
  tiene: boolean,
): EstadoConsentimiento {
  if (error) return 'sin_verificar';
  if (cargando || !verificados) return 'cargando';
  return tiene ? 'vigente' : 'no_vigente';
}

export const CASO_TABS = [
  { value: 'ecografias', label: 'Ecografías' },
  { value: 'resultados', label: 'Resultados' },
  { value: 'consentimientos', label: 'Consentimientos' },
  { value: 'ficha', label: 'Ficha clínica' },
  { value: 'cronologia', label: 'Cronología' },
] as const;

export type CasoTab = (typeof CASO_TABS)[number]['value'];

/** Valores de pestaña aceptados; cualquier otro vuelve a Ecografías. */
export function normalizarTab(valor: string | null): CasoTab {
  return CASO_TABS.some((tab) => tab.value === valor) ? (valor as CasoTab) : 'ecografias';
}

/** Orden determinista: la inferencia más reciente primero, con id como desempate. */
export function ordenarInferencias(datos: Inferencia[]): Inferencia[] {
  return [...datos].sort((a, b) => {
    const fecha = Date.parse(b.creado_en) - Date.parse(a.creado_en);
    return Number.isNaN(fecha) || fecha === 0 ? a.id.localeCompare(b.id) : fecha;
  });
}
