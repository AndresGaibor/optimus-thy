import type { EChartsOption } from 'echarts';
import { ChartSurface } from '../../../design-system/components/charts/ChartSurface';
import { EChart, type ChartOptionFactory } from '../../../design-system/components/charts/EChart';
import type { MetricasModelo } from '../../../api/metricas';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero, formatearPorcentaje } from '../formato';
import { resumenDe } from './calculos';

export interface ComparativaModelosProps {
  items: MetricasModelo[];
  seleccionadoId: string;
}

/** Tabla comparativa de volumen, revisión y tamaños muestrales por modelo. */
export function ComparativaModelos({ items, seleccionadoId }: ComparativaModelosProps) {
  const filas = items.map((item) => ({ item, resumen: resumenDe([item]) }));
  const porcentaje = (valor: number | null) => (valor === null ? null : valor * 100);
  const option: ChartOptionFactory = (tema): EChartsOption => ({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (valor) =>
        typeof valor === 'number'
          ? `${valor.toLocaleString('es-EC', { maximumFractionDigits: 1 })}%`
          : 'Sin denominador',
    },
    legend: { bottom: 0, textStyle: { color: tema.foreground } },
    grid: { top: 12, bottom: 38, left: 12, right: 24, containLabel: true },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { formatter: '{value}%', color: tema.muted },
      splitLine: { lineStyle: { color: tema.border } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: filas.map(
        ({ item }) =>
          `${item.modelo.nombre} ${versionMostrada(item.modelo.version)}${item.total === 0 ? ' · Sin inferencias' : ''}`,
      ),
      axisLabel: { color: tema.foreground, width: 120, overflow: 'break' },
    },
    series: [
      {
        type: 'bar',
        name: 'Cobertura',
        data: filas.map(({ resumen }) => porcentaje(resumen.cobertura)),
        itemStyle: { color: tema.chart1 },
        barMaxWidth: 20,
      },
      {
        type: 'bar',
        name: 'Aceptación entre revisadas',
        data: filas.map(({ resumen }) => porcentaje(resumen.aceptacion)),
        itemStyle: { color: tema.chart3 },
        barMaxWidth: 20,
      },
    ],
  });
  return (
    <ChartSurface
      title="Comparación entre modelos"
      description="Cobertura sobre el total; aceptación sobre las revisadas. No mide exactitud diagnóstica."
      table={
        <>
          <Table caption="Comparación entre modelos">
            <TableHeader>
              <TableRow>
                <TableHead>Modelo</TableHead>
                <TableHead className="text-right">N</TableHead>
                <TableHead className="text-right">Revisadas</TableHead>
                <TableHead className="text-right">Cobertura</TableHead>
                <TableHead className="text-right">Aceptación</TableHead>
                <TableHead className="text-right">Muestra</TableHead>
                <TableHead className="text-right">Válidas</TableHead>
                <TableHead className="text-right">Excluidas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((metricas) => {
                const resumen = resumenDe([metricas]);
                const validas = metricas.muestra.positivos + metricas.muestra.negativos;
                return (
                  <TableRow
                    key={metricas.modelo.id}
                    className={
                      metricas.modelo.id === seleccionadoId ? 'bg-surface-subtle' : undefined
                    }
                  >
                    <TableHead scope="row">
                      {metricas.modelo.nombre}
                      <span className="block text-xs font-normal text-muted-foreground">
                        Versión {versionMostrada(metricas.modelo.version)}
                      </span>
                    </TableHead>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(metricas.total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(resumen.revisadas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearPorcentaje(resumen.cobertura)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearPorcentaje(resumen.aceptacion)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(metricas.muestra.total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(validas)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(metricas.muestra.excluidos)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground">
            Cobertura = revisadas / N. Aceptación = acepta / revisadas. Muestra = inferencias
            benignas o malignas del período; válidas = positivas + negativas con referencia
            concluyente; excluidas quedan fuera de la distribución.
          </p>
        </>
      }
    >
      <EChart
        option={option}
        height={Math.max(160, items.length * 58 + 54)}
        ariaLabel={filas
          .map(
            ({ item, resumen }) =>
              `${item.modelo.nombre} ${versionMostrada(item.modelo.version)}: cobertura ${formatearPorcentaje(resumen.cobertura)}, aceptación ${formatearPorcentaje(resumen.aceptacion)}, N ${resumen.total}`,
          )
          .join('; ')}
      />
    </ChartSurface>
  );
}
