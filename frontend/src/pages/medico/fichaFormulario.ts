import type { CambiosFicha, Ficha } from '../../api/fichas';

/** Valores del formulario como texto editable; las listas se manejan aparte. */
export interface FormularioFicha {
  sexo: string;
  antecedente_familiar: '' | 'si' | 'no';
  tsh: string;
  tsh_unidad: string;
  tsh_fecha: string;
  t3: string;
  t3_unidad: string;
  t3_fecha: string;
  t4: string;
  t4_unidad: string;
  t4_fecha: string;
  tamano_nodulo_mm: string;
  lateralidad: string;
  composicion_nodulo: string;
  ecogenicidad: string;
  forma_nodulo: string;
  margenes_nodulo: string;
  focos_ecogenicos: string[];
  tirads: string;
  bethesda: string;
  resultado_histopatologico: string;
  estado_malignidad: string;
  cie10: string;
  tipo_diagnostico: string;
  tipo_consulta: string;
}

export const FORMULARIO_FICHA_VACIO: FormularioFicha = {
  sexo: '',
  antecedente_familiar: '',
  tsh: '',
  tsh_unidad: '',
  tsh_fecha: '',
  t3: '',
  t3_unidad: '',
  t3_fecha: '',
  t4: '',
  t4_unidad: '',
  t4_fecha: '',
  tamano_nodulo_mm: '',
  lateralidad: '',
  composicion_nodulo: '',
  ecogenicidad: '',
  forma_nodulo: '',
  margenes_nodulo: '',
  focos_ecogenicos: [],
  tirads: '',
  bethesda: '',
  resultado_histopatologico: '',
  estado_malignidad: '',
  cie10: '',
  tipo_diagnostico: '',
  tipo_consulta: '',
};

const CAMPOS_DE_TEXTO = [
  'sexo',
  'tsh',
  'tsh_unidad',
  'tsh_fecha',
  't3',
  't3_unidad',
  't3_fecha',
  't4',
  't4_unidad',
  't4_fecha',
  'tamano_nodulo_mm',
  'lateralidad',
  'composicion_nodulo',
  'ecogenicidad',
  'forma_nodulo',
  'margenes_nodulo',
  'tirads',
  'bethesda',
  'resultado_histopatologico',
  'estado_malignidad',
  'cie10',
  'tipo_diagnostico',
  'tipo_consulta',
] as const;

/** Convierte la ficha guardada en el estado editable del formulario. */
export function formularioDesdeFicha(ficha: Ficha | null): FormularioFicha {
  if (ficha === null) return { ...FORMULARIO_FICHA_VACIO, focos_ecogenicos: [] };
  return {
    sexo: ficha.sexo ?? '',
    antecedente_familiar:
      ficha.antecedente_familiar_cancer_tiroideo === true
        ? 'si'
        : ficha.antecedente_familiar_cancer_tiroideo === false
          ? 'no'
          : '',
    tsh: ficha.tsh ?? '',
    tsh_unidad: ficha.tsh_unidad ?? '',
    tsh_fecha: ficha.tsh_fecha ?? '',
    t3: ficha.t3 ?? '',
    t3_unidad: ficha.t3_unidad ?? '',
    t3_fecha: ficha.t3_fecha ?? '',
    t4: ficha.t4 ?? '',
    t4_unidad: ficha.t4_unidad ?? '',
    t4_fecha: ficha.t4_fecha ?? '',
    tamano_nodulo_mm: ficha.tamano_nodulo_mm ?? '',
    lateralidad: ficha.lateralidad ?? '',
    composicion_nodulo: ficha.composicion_nodulo ?? '',
    ecogenicidad: ficha.ecogenicidad ?? '',
    forma_nodulo: ficha.forma_nodulo ?? '',
    margenes_nodulo: ficha.margenes_nodulo ?? '',
    focos_ecogenicos: [...(ficha.focos_ecogenicos ?? [])],
    tirads: ficha.tirads ?? '',
    bethesda: ficha.bethesda ?? '',
    resultado_histopatologico: ficha.resultado_histopatologico ?? '',
    estado_malignidad: ficha.estado_malignidad ?? '',
    cie10: ficha.cie10 ?? '',
    tipo_diagnostico: ficha.tipo_diagnostico ?? '',
    tipo_consulta: ficha.tipo_consulta ?? '',
  };
}

const CAMPOS_DECIMALES = new Set<keyof FormularioFicha>(['tsh', 't3', 't4', 'tamano_nodulo_mm']);

function textoEquivalente(campo: keyof FormularioFicha, antes: string, despues: string) {
  if (antes === despues) return true;
  if (antes === '' || despues === '') return false;
  if (!CAMPOS_DECIMALES.has(campo)) return false;
  const valorAntes = Number(antes);
  const valorDespues = Number(despues);
  return (
    Number.isFinite(valorAntes) && Number.isFinite(valorDespues) && valorAntes === valorDespues
  );
}

/** Diferencia entre el formulario y lo guardado: solo se envía lo que cambió. */
export function construirCambios(inicial: FormularioFicha, actual: FormularioFicha): CambiosFicha {
  const cambios: CambiosFicha = {};
  for (const campo of CAMPOS_DE_TEXTO) {
    const antes = inicial[campo].trim();
    const despues = actual[campo].trim();
    if (!textoEquivalente(campo, antes, despues)) {
      cambios[campo] = despues === '' ? null : despues;
    }
  }
  if (inicial.antecedente_familiar !== actual.antecedente_familiar) {
    cambios.antecedente_familiar_cancer_tiroideo =
      actual.antecedente_familiar === 'si'
        ? true
        : actual.antecedente_familiar === 'no'
          ? false
          : null;
  }
  const antes = [...inicial.focos_ecogenicos].sort().join('|');
  const despues = [...actual.focos_ecogenicos].sort().join('|');
  if (antes !== despues) cambios.focos_ecogenicos = [...actual.focos_ecogenicos];
  return cambios;
}

export type ErroresFicha = Partial<Record<keyof FormularioFicha, string>>;

export { fechaLocalHoy, validarFormularioFicha } from './fichaValidacion';

/** Campos de texto del formulario; las listas y el antecedente se tratan aparte. */
export type CampoTexto = Exclude<
  keyof FormularioFicha,
  'focos_ecogenicos' | 'antecedente_familiar'
>;

/** Datos que comparten las secciones del formulario de ficha. */
export interface PropsCamposFicha {
  valores: FormularioFicha;
  deshabilitado: boolean;
  cambiarTexto: (campo: CampoTexto, valor: string) => void;
}
