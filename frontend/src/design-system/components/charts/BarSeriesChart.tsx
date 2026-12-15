import type { EChartsOption } from 'echarts';
import type { ReactNode } from 'react';
import { ChartSurface } from './ChartSurface';
import { EChart, type ChartOptionFactory } from './EChart';
import { eje } from './ejes';

export interface BarSeriesPoint {
  /** Etiqueta del eje; breve. */
  label: string;
  /** Primera línea del tooltip, por ejemplo la fecha completa. */
  tooltipLabel: string;
  /** Segunda línea opcional del tooltip, por ejemplo «Día en curso». */
  note?: string;
  value: number;
}

export interface BarSeriesChartProps {
  title: string;
  description?: ReactNode;
  data: BarSeriesPoint[];
  seriesName: string;
  /** Tabla equivalente con todas las filas; habilita el selector Gráfico / Tabla. */
  table: ReactNode;
  /** Nombre accesible del selector de vista. */
  viewLabel?: string;
  /** Resumen accesible del gráfico (rango, total y máximo). */
  summary: string;
  /** Muestra una etiqueta del eje cada `labelEvery` barras; 1 muestra todas. */
  labelEvery?: number;
  actions?: ReactNode;
  footer?: ReactNode;
  height?: number;
}

/**
 * ## Cuándo usarlo
 * Para contar eventos por intervalo discreto (día o semana) con una barra por intervalo, incluidos los ceros.
 * ## Cuándo no usarlo
 * No para tendencias interpoladas ni para partes de un total; usa `TimeSeriesChart` o una lista de barras.
 * ## Anatomía
 * Superficie con indicadores en la descripción, barras verticales desde cero, eje Y con enteros, tooltip y tabla equivalente.
 * ## Accesibilidad
 * El lienzo expone el resumen recibido; los valores completos están en la vista Tabla. Los intervalos nunca se omiten, solo se espacian las etiquetas del eje.
 * ## Responsive
 * El eje reduce etiquetas según `labelEvery`; el lienzo se ajusta al ancho del panel y recalcula al redimensionar.
 */
export function BarSeriesChart({
  title,
  description,
  data,
  seriesName,
  table,
  viewLabel,
  summary,
  labelEvery = 1,
  actions,
  footer,
  height = 220,
}: BarSeriesChartProps) {
  const option: ChartOptionFactory = (theme): EChartsOption => ({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: theme.surface,
      borderColor: theme.border,
      textStyle: { color: theme.foreground, fontSize: 12 },
      formatter: (parametros) => {
        const lista = Array.isArray(parametros) ? parametros : [parametros];
        const indice = lista[0]?.dataIndex ?? 0;
        const punto = data[indice];
        if (!punto) return '';
        const nota = punto.note ? `<br/>${punto.note}` : '';
        return `${punto.tooltipLabel}<br/><strong>${punto.value.toLocaleString('es-EC')}</strong> ${seriesName.toLowerCase()}${nota}`;
      },
    },
    grid: { left: 8, right: 8, top: 12, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      data: data.map((punto) => punto.label),
      ...eje(theme),
      splitLine: { show: false },
      axisLabel: {
        color: theme.muted,
        fontSize: 11,
        interval: Math.max(labelEvery, 1) - 1,
        // Solo se omite una etiqueta si realmente se solapa (anchos muy estrechos); las barras y la tabla conservan todos los datos.
        hideOverlap: true,
      },
    },
    yAxis: {
      type: 'value',
      min: 0,
      minInterval: 1,
      ...eje(theme),
      axisLine: { show: false },
    },
    series: [
      {
        name: seriesName,
        type: 'bar',
        data: data.map((punto) => punto.value),
        barMaxWidth: 28,
        itemStyle: { color: theme.chart1, borderRadius: [2, 2, 0, 0] },
        emphasis: { itemStyle: { color: theme.chart1 } },
      },
    ],
  });
  return (
    <ChartSurface
      title={title}
      {...(description ? { description } : {})}
      {...(actions ? { actions } : {})}
      {...(footer ? { footer } : {})}
      {...(viewLabel ? { viewLabel } : {})}
      table={table}
    >
      <EChart option={option} ariaLabel={`${title}. ${summary}`} height={height} />
    </ChartSurface>
  );
}
