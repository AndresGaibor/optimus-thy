import type { MetricasModelo } from '../../../api/metricas';
import type { BadgeTone } from '../../../design-system/tones';
import { formatearNumero, formatearPorcentaje, proporcion } from '../formato';

export interface ResumenMetricas {
  total: number;
  revisadas: number;
  acepta: number;
  corrige: number;
  descarta: number;
  pendiente: number;
  cobertura: number | null;
  aceptacion: number | null;
  acuerdo: number | null;
}

type ConteosMetricas = Pick<
  ResumenMetricas,
  'total' | 'revisadas' | 'acepta' | 'corrige' | 'descarta' | 'pendiente'
>;

/** Suma las decisiones de uno o varios modelos sin mezclar denominadores. */
export function resumenDe(items: MetricasModelo[]): ResumenMetricas {
  const inicial: ConteosMetricas = {
    total: 0,
    revisadas: 0,
    acepta: 0,
    corrige: 0,
    descarta: 0,
    pendiente: 0,
  };
  const suma = items.reduce<ConteosMetricas>(
    (resumen, fila) => ({
      total: resumen.total + fila.total,
      revisadas: resumen.revisadas + fila.acepta + fila.corrige + fila.descarta,
      acepta: resumen.acepta + fila.acepta,
      corrige: resumen.corrige + fila.corrige,
      descarta: resumen.descarta + fila.descarta,
      pendiente: resumen.pendiente + fila.pendiente,
    }),
    inicial,
  );
  return {
    ...suma,
    cobertura: proporcion(suma.revisadas, suma.total),
    aceptacion: proporcion(suma.acepta, suma.revisadas),
    acuerdo: proporcion(suma.acepta, suma.total),
  };
}

export interface EstadoRoc {
  texto: string;
  tono: BadgeTone;
  detalle: string;
}

/** Estado de la curva a partir de los puntos y del motivo de omisión que envía la API. */
export function estadoRoc(metricas: MetricasModelo): EstadoRoc {
  if (metricas.roc_motivo) {
    return {
      texto: 'Oculta',
      tono: 'warning',
      detalle: metricas.roc_motivo,
    };
  }
  if (metricas.roc.auc === null || metricas.roc.puntos.length === 0) {
    return {
      texto: 'Sin datos',
      tono: 'neutral',
      detalle: 'No hay puntos suficientes para calcular una curva ROC.',
    };
  }
  return {
    texto: 'Disponible',
    tono: 'success',
    detalle: 'La curva usa inferencias benignas y malignas con referencia concluyente.',
  };
}

/** Texto del denominador de una métrica, con su unidad explícita. */
export function denominador(parte: number, total: number): string {
  return `${formatearNumero(parte)} de ${formatearNumero(total)} inferencias`;
}

/** Porcentaje listo para tabla, o guion cuando no hay denominador. */
export function porcentajeDe(parte: number, total: number): string {
  return formatearPorcentaje(proporcion(parte, total));
}

/** Etiqueta de la unidad de la muestra que respalda las visualizaciones. */
export function unidadMuestra(unidad: string): string {
  return unidad === 'inferencia' ? 'inferencia' : unidad;
}
