import type { EChartsOption } from 'echarts';
import type { MetricasModelo } from '../../../api/metricas';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { ChartSurface } from '../../../design-system/components/charts/ChartSurface';
import { EChart, type ChartOptionFactory } from '../../../design-system/components/charts/EChart';
import { cn } from '../../../design-system/lib/cn';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero } from '../formato';

const SERIES = [
  { clave: 'acepta', etiqueta: 'Acepta', clase: 'bg-chart-1' },
  { clave: 'corrige', etiqueta: 'Corrige', clase: 'bg-chart-2' },
  { clave: 'descarta', etiqueta: 'Descarta', clase: 'bg-chart-3' },
  { clave: 'pendiente', etiqueta: 'Pendiente', clase: 'bg-chart-4' },
] as const;

const COLORES = ['chart1', 'chart2', 'chart3', 'chart4'] as const;

export interface BarrasApiladasProps {
  items: MetricasModelo[];
}

/** Barras apiladas con la composición de la revisión de cada modelo. */
export function BarrasApiladas({ items }: BarrasApiladasProps) {
  const etiquetas = items.map(
    (item) =>
      `${item.modelo.nombre} ${versionMostrada(item.modelo.version)}${item.total === 0 ? ' · Sin inferencias' : ''}`,
  );
  const resumen = items
    .map(
      (item) =>
        `${item.modelo.nombre} ${versionMostrada(item.modelo.version)}: ${formatearNumero(
          item.acepta,
        )} acepta, ${formatearNumero(item.corrige)} corrige, ${formatearNumero(
          item.descarta,
        )} descarta y ${formatearNumero(item.pendiente)} pendientes de ${formatearNumero(
          item.total,
        )} inferencias`,
    )
    .join('; ');
  const altura = Math.max(140, items.length * 36);

  const option: ChartOptionFactory = (theme): EChartsOption => ({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: theme.surface,
      borderColor: theme.border,
      textStyle: { color: theme.foreground, fontSize: 12 },
    },
    legend: { show: false },
    grid: { left: 4, right: 16, top: 8, bottom: 4, containLabel: true },
    xAxis: {
      type: 'value',
      min: 0,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: theme.muted, fontSize: 11 },
      splitLine: { lineStyle: { color: theme.border } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: etiquetas,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: theme.foreground,
        fontSize: 11,
        width: 156,
        overflow: 'break',
        lineHeight: 13,
      },
      splitLine: { show: false },
    },
    series: SERIES.map((serie, indice) => ({
      name: serie.etiqueta,
      type: 'bar',
      stack: 'decisiones',
      barMaxWidth: 18,
      data: items.map((item) => (item.total === 0 ? null : item[serie.clave])),
      itemStyle: { color: theme[COLORES[indice] ?? 'chart1'] },
    })),
  });

  return (
    <ChartSurface
      title="Composición de la revisión por modelo"
      description="Cada barra suma las inferencias del modelo en el período, según la decisión médica registrada."
      footer="La aceptación entre revisadas se calcula con las inferencias que ya tienen decisión; los pendientes se muestran aparte."
      table={
        <Table caption="Decisiones por modelo">
          <TableHeader>
            <TableRow>
              <TableHead>Modelo</TableHead>
              <TableHead className="text-right">Acepta</TableHead>
              <TableHead className="text-right">Corrige</TableHead>
              <TableHead className="text-right">Descarta</TableHead>
              <TableHead className="text-right">Pendiente</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.modelo.id}>
                <TableHead scope="row">
                  {item.modelo.nombre}
                  <span className="block text-xs font-normal text-muted-foreground">
                    Versión {versionMostrada(item.modelo.version)}
                  </span>
                </TableHead>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(item.acepta)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(item.corrige)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(item.descarta)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(item.pendiente)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(item.total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      }
    >
      <EChart
        option={option}
        ariaLabel={`Composición de la revisión por modelo. ${resumen}.`}
        height={altura}
      />
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((serie) => (
          <li key={serie.clave} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn('inline-block size-2.5 rounded-full', serie.clase)}
            />
            {serie.etiqueta}
          </li>
        ))}
      </ul>
    </ChartSurface>
  );
}
