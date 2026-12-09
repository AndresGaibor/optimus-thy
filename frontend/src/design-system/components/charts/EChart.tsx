import type { EChartsOption } from 'echarts';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
  GridComponent,
  GraphicComponent,
  LegendComponent,
  TooltipComponent,
  type GridComponentOption,
  type LegendComponentOption,
  type TooltipComponentOption,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

echarts.use([
  LineChart,
  BarChart,
  PieChart,
  GridComponent,
  GraphicComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
]);

export type ChartTheme = {
  foreground: string;
  muted: string;
  border: string;
  surface: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
};

export type ChartOptionFactory = (theme: ChartTheme) => EChartsOption;

type TooltipOption = TooltipComponentOption;
type GridOption = GridComponentOption;
type LegendOption = LegendComponentOption;
export type ChartOption = EChartsOption & {
  tooltip?: TooltipOption;
  grid?: GridOption;
  legend?: LegendOption;
};

function leerTema(): ChartTheme {
  const estilos = getComputedStyle(document.documentElement);
  const valor = (nombre: string, respaldo: string) =>
    estilos.getPropertyValue(nombre).trim() || respaldo;
  return {
    foreground: valor('--foreground', '#18232f'),
    muted: valor('--muted-foreground', '#526173'),
    border: valor('--border', '#dce2e8'),
    surface: valor('--surface', '#ffffff'),
    chart1: valor('--chart-1', '#16697a'),
    chart2: valor('--chart-2', '#b45309'),
    chart3: valor('--chart-3', '#5b4b8a'),
    chart4: valor('--chart-4', '#5b7285'),
    chart5: valor('--chart-5', '#0e7490'),
    chart6: valor('--chart-6', '#9d174d'),
  };
}

export interface EChartProps {
  /** Construye la opción a partir de los colores semánticos del tema activo. */
  option: ChartOptionFactory;
  /** Resumen accesible del gráfico; los valores completos viven en la tabla asociada. */
  ariaLabel: string;
  /** Altura del lienzo en píxeles. */
  height?: number;
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Solo dentro de `ChartSurface` para dibujar una visualización ya validada.
 * ## Cuándo no usarlo
 * No para datos sin tabla equivalente ni para decorar una página.
 * ## Anatomía
 * Contenedor con `role="img"`, resumen accesible y un lienzo ECharts que se redimensiona con su padre.
 * ## Accesibilidad
 * Expone una descripción textual; la tabla visible de `ChartSurface` contiene todos los valores. Respeta `prefers-reduced-motion`.
 * ## Responsive
 * Ocupa el ancho disponible y conserva la altura indicada; recalcula al cambiar el contenedor.
 */
export function EChart({ option, ariaLabel, height = 240, className }: EChartProps) {
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo) return;
    if (
      typeof HTMLCanvasElement === 'undefined' ||
      typeof ResizeObserver === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    let grafico: ReturnType<typeof echarts.init>;
    try {
      grafico = echarts.init(nodo, undefined, { renderer: 'canvas' });
    } catch {
      return;
    }
    let cancelado = false;

    const aplicar = () => {
      if (cancelado) return;
      grafico.setOption(
        {
          animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : true,
          animationDuration: 240,
          textStyle: {
            fontFamily: getComputedStyle(document.body).fontFamily,
            color: leerTema().foreground,
          },
          ...option(leerTema()),
        },
        true,
      );
    };
    aplicar();

    const observador = new ResizeObserver(() => grafico.resize());
    observador.observe(nodo);
    const tema = new MutationObserver(aplicar);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelado = true;
      observador.disconnect();
      tema.disconnect();
      grafico.dispose();
    };
  }, [option]);

  return (
    <div
      ref={contenedor}
      role="img"
      aria-label={ariaLabel}
      className={cn('w-full', className)}
      style={{ height }}
    />
  );
}

export interface ChartSurfaceProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** Tabla o lista equivalente para lectores de pantalla y exportación manual. */
  table?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Para presentar una visualización con título, alcance, acciones y datos equivalentes.
 * ## Cuándo no usarlo
 * No para métricas sueltas; usa `MetricCard` o `MetricStrip`.
 * ## Anatomía
 * Encabezado, superficie del gráfico, detalle opcional y tabla plegable.
 * ## Accesibilidad
 * El título es `h2`; la tabla equivalente se abre con teclado y el gráfico expone un resumen.
 * ## Responsive
 * El encabezado se apila en pantallas estrechas y las acciones pasan debajo del título.
 */
export function ChartSurface({
  title,
  description,
  actions,
  children,
  table,
  footer,
  className,
}: ChartSurfaceProps) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col overflow-hidden rounded-panel border border-border bg-surface shadow-xs',
        className,
      )}
    >
      <header className="flex flex-col gap-3 border-b border-border-subtle px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-title text-foreground">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-small text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      <div className="min-w-0 flex-1 px-3 py-3 sm:px-4">{children}</div>
      {table ? (
        <details className="group border-t border-border-subtle px-4 py-2.5">
          <summary className="cursor-pointer select-none text-caption font-medium text-muted-foreground hover:text-foreground">
            Ver tabla de datos
          </summary>
          <div className="mt-3 overflow-x-auto">{table}</div>
        </details>
      ) : null}
      {footer ? (
        <p className="border-t border-border-subtle px-4 py-2.5 text-caption text-muted-foreground">
          {footer}
        </p>
      ) : null}
    </section>
  );
}
