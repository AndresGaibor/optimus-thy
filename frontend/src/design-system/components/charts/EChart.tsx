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
import { useEffect, useRef } from 'react';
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
  const aplicarRef = useRef<(() => void) | null>(null);
  const opcionActual = useRef(option);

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
          ...opcionActual.current(leerTema()),
        },
        true,
      );
    };
    aplicarRef.current = aplicar;
    aplicar();

    const observador = new ResizeObserver(() => grafico.resize());
    observador.observe(nodo);
    const tema = new MutationObserver(aplicar);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelado = true;
      aplicarRef.current = null;
      observador.disconnect();
      tema.disconnect();
      grafico.dispose();
    };
  }, []);

  // El lienzo se crea una vez; un cambio de datos solo vuelve a aplicar la opción.
  useEffect(() => {
    if (opcionActual.current === option) return;
    opcionActual.current = option;
    aplicarRef.current?.();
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
