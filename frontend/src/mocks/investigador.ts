import type { CohorteInvestigacion } from '../api/cohortes';
import type { ListaDatasets } from '../api/datasets';
import type { Errores } from '../api/errores';
import type { MetricasModelo } from '../api/metricas';

const MODELO_SWIN = {
  id: '7f3a1c92-aaaa-bbbb-cccc-000000000001',
  nombre: 'Swin',
  version: '1.2.0',
  hash_pesos: 'b'.repeat(64),
};

const MODELO_PREPROCESADO = {
  id: '7f3a1c92-aaaa-bbbb-cccc-000000000002',
  nombre: 'BGAU-Net',
  version: '0.9.4',
  hash_pesos: 'c'.repeat(64),
};

/** Agregados sintéticos para el modo demostración del investigador. */
export const metricasDemo: MetricasModelo[] = [
  {
    modelo: MODELO_SWIN,
    total: 186,
    acepta: 121,
    corrige: 38,
    descarta: 17,
    pendiente: 10,
    acuerdo: 0.65,
    por_resultado: [
      { resultado: 'benigno', total: 84, acepta: 62, corrige: 12, descarta: 7, pendiente: 3 },
      { resultado: 'maligno', total: 58, acepta: 41, corrige: 11, descarta: 4, pendiente: 2 },
      { resultado: 'sin_nodulo', total: 44, acepta: 18, corrige: 15, descarta: 6, pendiente: 5 },
    ],
    roc: {
      auc: 0.86,
      puntos: [
        { fpr: 0, tpr: 0 },
        { fpr: 0.05, tpr: 0.31 },
        { fpr: 0.12, tpr: 0.55 },
        { fpr: 0.2, tpr: 0.69 },
        { fpr: 0.34, tpr: 0.8 },
        { fpr: 0.52, tpr: 0.9 },
        { fpr: 0.71, tpr: 0.95 },
        { fpr: 1, tpr: 1 },
      ],
    },
    distribucion: [
      { rango: '0.0-0.2', negativos: 31, positivos: 3 },
      { rango: '0.2-0.4', negativos: 22, positivos: 7 },
      { rango: '0.4-0.6', negativos: 14, positivos: 12 },
      { rango: '0.6-0.8', negativos: 9, positivos: 26 },
      { rango: '0.8-1.0', negativos: 4, positivos: 38 },
    ],
  },
  {
    modelo: MODELO_PREPROCESADO,
    total: 94,
    acepta: 52,
    corrige: 24,
    descarta: 11,
    pendiente: 7,
    acuerdo: 0.55,
    por_resultado: [
      { resultado: 'benigno', total: 51, acepta: 33, corrige: 9, descarta: 5, pendiente: 4 },
      { resultado: 'maligno', total: 27, acepta: 13, corrige: 9, descarta: 3, pendiente: 2 },
      { resultado: 'sin_nodulo', total: 16, acepta: 6, corrige: 6, descarta: 3, pendiente: 1 },
    ],
    roc: {
      auc: 0.74,
      puntos: [
        { fpr: 0, tpr: 0 },
        { fpr: 0.08, tpr: 0.22 },
        { fpr: 0.2, tpr: 0.41 },
        { fpr: 0.33, tpr: 0.6 },
        { fpr: 0.5, tpr: 0.72 },
        { fpr: 0.7, tpr: 0.83 },
        { fpr: 1, tpr: 1 },
      ],
    },
    distribucion: [
      { rango: '0.0-0.2', negativos: 18, positivos: 4 },
      { rango: '0.2-0.4', negativos: 14, positivos: 8 },
      { rango: '0.4-0.6', negativos: 9, positivos: 9 },
      { rango: '0.6-0.8', negativos: 6, positivos: 14 },
      { rango: '0.8-1.0', negativos: 3, positivos: 9 },
    ],
  },
];

export const modelosInvestigacionDemo = [MODELO_SWIN, MODELO_PREPROCESADO];

export const cohortesDemo: CohorteInvestigacion[] = [
  {
    id: 'cohorte-demo-1',
    nombre: 'Nódulos mayores de 10 mm',
    filtros: { edad_min: 18, tirads: 'IV', desde: '2025-01-01' },
    total_casos: 128,
    creado_en: '2026-10-14T15:20:00Z',
    actualizado_en: '2026-11-02T09:10:00Z',
  },
  {
    id: 'cohorte-demo-2',
    nombre: 'Seguimiento Bethesda V-VI',
    filtros: { bethesda: 'V', tipo_diagnostico: 'sospechoso' },
    total_casos: 47,
    creado_en: '2026-09-28T11:05:00Z',
    actualizado_en: '2026-10-30T16:40:00Z',
  },
];

export const datasetsDemo: ListaDatasets = {
  total: 1,
  items: [
    {
      id: 'dataset-demo-1',
      nombre: 'Nódulos tiroideos anonimizados',
      descripcion: 'Lote sintético para validación interna del modelo.',
      total_casos: 240,
      k: 5,
      k_efectivo: 5,
      huella: 'd'.repeat(64),
      criterios: { institucion: 'Hospital Demo', periodo: '2025-2026' },
      creado_en: '2026-11-07T10:30:00Z',
    },
  ],
};

function errorDemo(
  id: string,
  tipo: 'falso_positivo' | 'falso_negativo',
  caso: string,
  paciente: string,
  resultado: string,
  corregido: string,
  confianza: number,
  creado: string,
) {
  return {
    id,
    tipo,
    creado_en: creado,
    caso_id: `caso-${id}`,
    caso_codigo: caso,
    paciente_codigo: paciente,
    modelo: MODELO_SWIN,
    imagen: { id: `imagen-${id}`, hash_sha256: 'e'.repeat(64) },
    resultado,
    resultado_corregido: corregido,
    confianza,
  };
}

export const erroresDemo: Errores = {
  total: 4,
  falsos_positivos: 2,
  falsos_negativos: 2,
  items: [
    errorDemo(
      'error-001',
      'falso_positivo',
      'CASO-0412',
      'PAC-0188',
      'maligno',
      'benigno',
      0.72,
      '2026-11-22T10:14:00Z',
    ),
    errorDemo(
      'error-002',
      'falso_negativo',
      'CASO-0398',
      'PAC-0161',
      'benigno',
      'maligno',
      0.61,
      '2026-11-20T16:40:00Z',
    ),
    errorDemo(
      'error-003',
      'falso_positivo',
      'CASO-0371',
      'PAC-0144',
      'maligno',
      'benigno',
      0.68,
      '2026-11-18T09:05:00Z',
    ),
    errorDemo(
      'error-004',
      'falso_negativo',
      'CASO-0350',
      'PAC-0129',
      'sin_nodulo',
      'benigno',
      0.57,
      '2026-11-15T12:25:00Z',
    ),
  ],
};
