import type { EChartsOption } from 'echarts';
import { ChartSurface, EChart, type ChartOptionFactory, type ChartTheme } from './EChart';

export type ChartPoint = { label: string; value: number };

function eje(theme: ChartTheme) {
  return {
    axisLine: { lineStyle: { color: theme.border } },
    axisTick: { show: false },
    axisLabel: { color: theme.muted, fontSize: 11 },
    splitLine: { lineStyle: { color: theme.border, type: 'dashed' as const } },
  };
}

export interface TimeSeriesChartProps {
  title: string;
  description?: string;
  data: ChartPoint[];
  seriesName: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  height?: number;
  formatValue?: (value: number) => string;
}

/**
 * ## Cuándo usarlo
 * Para evolución temporal de una sola serie con intervalo conocido.
 * ## Cuándo no usarlo
 * No para categorías sin orden temporal ni para comparar partes de un total.
 * ## Anatomía
 * Superficie, área y línea, eje temporal, tooltip y tabla de datos.
 * ## Accesibilidad
 * Resumen con el total y el máximo; la tabla contiene fecha y valor.
 * ## Responsive
 * El área se adapta al ancho de la tarjeta y reduce etiquetas cuando no caben.
 */
export function TimeSeriesChart({
  title,
  description,
  data,
  seriesName,
  actions,
  footer,
  height = 230,
  formatValue = (value) => value.toLocaleString('es-EC'),
}: TimeSeriesChartProps) {
  const total = data.reduce((suma, punto) => suma + punto.value, 0);
  const maximo = data.reduce((max, punto) => Math.max(max, punto.value), 0);
  const resumen =
    data.length === 0
      ? 'Sin datos en el período.'
      : `${seriesName}: ${formatValue(total)} en total; máximo ${formatValue(maximo)}.`;

  const option: ChartOptionFactory = (theme): EChartsOption => ({
    tooltip: {
      trigger: 'axis',
      backgroundColor: theme.surface,
      borderColor: theme.border,
      textStyle: { color: theme.foreground, fontSize: 12 },
      valueFormatter: (value) => formatValue(Number(value)),
    },
    grid: { left: 8, right: 12, top: 16, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: data.map((punto) => punto.label),
      ...eje(theme),
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      ...eje(theme),
      axisLine: { show: false },
    },
    series: [
      {
        name: seriesName,
        type: 'line',
        data: data.map((punto) => punto.value),
        smooth: false,
        symbol: 'circle',
        symbolSize: 5,
        showSymbol: data.length <= 31,
        lineStyle: { width: 2, color: theme.chart1 },
        itemStyle: { color: theme.chart1, borderColor: theme.surface, borderWidth: 1 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${theme.chart1}40` },
              { offset: 1, color: `${theme.chart1}00` },
            ],
          },
        },
        emphasis: { focus: 'series' },
      },
    ],
  });

  return (
    <ChartSurface
      title={title}
      {...(description ? { description } : {})}
      {...(actions ? { actions } : {})}
      {...(footer ? { footer } : {})}
      table={
        <table className="w-full text-left text-small">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="py-1.5 pr-4 font-medium">
                Período
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {seriesName}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((punto) => (
              <tr key={punto.label} className="border-b border-border-subtle last:border-0">
                <th scope="row" className="py-1.5 pr-4 font-normal">
                  {punto.label}
                </th>
                <td className="py-1.5 text-right tabular-nums">{formatValue(punto.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <EChart option={option} ariaLabel={resumen} height={height} />
    </ChartSurface>
  );
}

export interface HorizontalBarChartProps {
  title: string;
  description?: string;
  data: ChartPoint[];
  seriesName: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  height?: number;
  maxItems?: number;
}

/**
 * ## Cuándo usarlo
 * Para comparar categorías nominales ordenadas por magnitud.
 * ## Cuándo no usarlo
 * No para series temporales ni para proporciones de un total.
 * ## Anatomía
 * Barras horizontales desde cero, etiquetas y valores, tooltip y tabla.
 * ## Accesibilidad
 * La tabla conserva el orden y los valores; el resumen indica el máximo.
 * ## Responsive
 * Las etiquetas largas se recortan en el eje y se muestran completas en la tabla.
 */
export function HorizontalBarChart({
  title,
  description,
  data,
  seriesName,
  actions,
  footer,
  height = 300,
  maxItems = 8,
}: HorizontalBarChartProps) {
  const visibles = data.slice(0, maxItems);
  const maximo = visibles.reduce((max, punto) => Math.max(max, punto.value), 0);
  const option: ChartOptionFactory = (theme): EChartsOption => ({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: theme.surface,
      borderColor: theme.border,
      textStyle: { color: theme.foreground, fontSize: 12 },
    },
    grid: { left: 4, right: 34, top: 6, bottom: 4, containLabel: true },
    xAxis: {
      type: 'value',
      min: 0,
      ...(maximo === 0 ? { max: 1 } : {}),
      ...eje(theme),
      axisLine: { show: false },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: visibles.map((punto) => punto.label),
      ...eje(theme),
      axisLabel: {
        color: theme.foreground,
        fontSize: 11,
        width: 156,
        overflow: 'break',
        lineHeight: 13,
      },
      splitLine: { show: false },
    },
    series: [
      {
        name: seriesName,
        type: 'bar',
        data: visibles.map((punto) => punto.value),
        barMaxWidth: 12,
        itemStyle: { color: theme.chart1, borderRadius: [0, 3, 3, 0] },
        label: {
          show: true,
          position: 'right',
          color: theme.foreground,
          fontSize: 11,
          formatter: ({ value }) => Number(value).toLocaleString('es-EC'),
        },
      },
    ],
  });
  return (
    <ChartSurface
      title={title}
      {...(description ? { description } : {})}
      {...(actions ? { actions } : {})}
      {...(footer ? { footer } : {})}
      table={
        <table className="w-full text-left text-small">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="py-1.5 pr-4 font-medium">
                Categoría
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {seriesName}
              </th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((punto) => (
              <tr key={punto.label} className="border-b border-border-subtle last:border-0">
                <th scope="row" className="py-1.5 pr-4 font-normal">
                  {punto.label}
                </th>
                <td className="py-1.5 text-right tabular-nums">
                  {punto.value.toLocaleString('es-EC')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <EChart option={option} ariaLabel={`${seriesName} por categoría`} height={height} />
    </ChartSurface>
  );
}

export interface DonutDatum {
  label: string;
  value: number;
  color?: string;
}

export interface DonutChartProps {
  title: string;
  description?: string;
  data: DonutDatum[];
  centerLabel: string;
  centerValue: string;
  actions?: React.ReactNode;
  footer?: React.ReactNode;
  height?: number;
}

/**
 * ## Cuándo usarlo
 * Para partes mutuamente excluyentes de un mismo total y hasta cinco categorías.
 * ## Cuándo no usarlo
 * No para series temporales ni para categorías que se solapan.
 * ## Anatomía
 * Anillo, centro con el total, leyenda y tabla.
 * ## Accesibilidad
 * El total y cada parte están en la tabla; nunca se depende solo del color.
 * ## Responsive
 * La leyenda pasa debajo del anillo en anchos estrechos.
 */
export function DonutChart({
  title,
  description,
  data,
  centerLabel,
  centerValue,
  actions,
  footer,
  height = 240,
}: DonutChartProps) {
  const total = data.reduce((suma, dato) => suma + dato.value, 0);
  const option: ChartOptionFactory = (theme): EChartsOption => ({
    color: [theme.chart1, theme.chart2, theme.chart3, theme.chart4, theme.chart5, theme.chart6],
    tooltip: {
      trigger: 'item',
      backgroundColor: theme.surface,
      borderColor: theme.border,
      textStyle: { color: theme.foreground, fontSize: 12 },
      valueFormatter: (value) => `${Number(value).toLocaleString('es-EC')}`,
    },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { color: theme.muted, fontSize: 11 },
    },
    series: [
      {
        type: 'pie',
        radius: ['56%', '78%'],
        center: ['50%', '43%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: { borderColor: theme.surface, borderWidth: 2 },
        data: data.map((dato, indice) => {
          const paleta = [
            theme.chart1,
            theme.chart2,
            theme.chart3,
            theme.chart4,
            theme.chart5,
            theme.chart6,
          ];
          return {
            name: dato.label,
            value: dato.value,
            itemStyle: { color: dato.color ?? paleta[indice % paleta.length] ?? theme.chart1 },
          };
        }),
      },
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '36%',
        style: {
          text: centerValue,
          fill: theme.foreground,
          fontSize: 24,
          fontWeight: 600,
        },
      },
      {
        type: 'text',
        left: 'center',
        top: '48%',
        style: {
          text: centerLabel,
          fill: theme.muted,
          fontSize: 10,
        },
      },
    ],
  });
  return (
    <ChartSurface
      title={title}
      {...(description ? { description } : {})}
      {...(actions ? { actions } : {})}
      {...(footer ? { footer } : {})}
      table={
        <table className="w-full text-left text-small">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="py-1.5 pr-4 font-medium">
                Categoría
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                Total
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                Porcentaje
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((dato) => (
              <tr key={dato.label} className="border-b border-border-subtle last:border-0">
                <th scope="row" className="py-1.5 pr-4 font-normal">
                  {dato.label}
                </th>
                <td className="py-1.5 text-right tabular-nums">
                  {dato.value.toLocaleString('es-EC')}
                </td>
                <td className="py-1.5 text-right tabular-nums">
                  {total === 0 ? '—' : `${((dato.value / total) * 100).toFixed(1)} %`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <EChart
        option={option}
        ariaLabel={`${title}: ${data.map((dato) => `${dato.label} ${dato.value}`).join(', ')}`}
        height={height}
      />
    </ChartSurface>
  );
}

export { ChartSurface, EChart };
