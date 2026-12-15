import type { ChartTheme } from './EChart';

/** Estilo común de los ejes cartesianos, tomado del tema vigente. */
export function eje(theme: ChartTheme) {
  return {
    axisLine: { lineStyle: { color: theme.border } },
    axisTick: { show: false },
    axisLabel: { color: theme.muted, fontSize: 11 },
    splitLine: { lineStyle: { color: theme.border, type: 'dashed' as const } },
  };
}
