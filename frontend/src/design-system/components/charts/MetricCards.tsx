import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface MetricCardProps {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  /** Variación ya formateada, por ejemplo `+12 %`; no se calcula aquí. */
  trend?: { texto: string; direccion: 'sube' | 'baja' | 'igual'; descripcion: string };
  icon?: ReactNode;
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Para un único indicador con su etiqueta y contexto.
 * ## Cuándo no usarlo
 * No para tendencias sin período comparable ni para datos clínicos sin unidad.
 * ## Anatomía
 * Etiqueta, valor, detalle y variación opcional con icono.
 * ## Accesibilidad
 * La variación incluye una descripción textual además del color y la flecha.
 * ## Responsive
 * Se apila en una columna dentro de `MetricStrip`; no impone ancho propio.
 */
export function MetricCard({ label, value, detail, trend, icon, className }: MetricCardProps) {
  const IconoTendencia =
    trend?.direccion === 'sube'
      ? ArrowUpRight
      : trend?.direccion === 'baja'
        ? ArrowDownRight
        : Minus;
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1 border-l-2 border-border-subtle px-3 py-1.5 first:border-l-0 first:pl-0',
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-caption font-medium text-muted-foreground">
        {icon ? <span className="text-muted-foreground">{icon}</span> : null}
        {label}
      </div>
      <div className="text-metric tabular-nums text-foreground">{value}</div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {trend ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 text-caption font-medium',
              trend.direccion === 'sube'
                ? 'text-success'
                : trend.direccion === 'baja'
                  ? 'text-danger'
                  : 'text-muted-foreground',
            )}
          >
            <IconoTendencia aria-hidden="true" className="size-3" />
            {trend.texto}
            <span className="sr-only">, {trend.descripcion}</span>
          </span>
        ) : null}
        {detail ? <span className="text-caption text-muted-foreground">{detail}</span> : null}
      </div>
    </div>
  );
}

export interface MetricStripProps {
  children: ReactNode;
  label?: string;
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Para agrupar de tres a seis indicadores del mismo nivel y período.
 * ## Cuándo no usarlo
 * No para métricas de modelos distintos ni para tablas.
 * ## Anatomía
 * Superficie con borde, fila de `MetricCard` y etiqueta accesible del grupo.
 * ## Accesibilidad
 * Usa `role="group"` con nombre; cada tarjeta conserva su etiqueta y detalle.
 * ## Responsive
 * Una columna en móvil, dos desde 40rem y todas en fila desde 64rem.
 */
export function MetricStrip({ children, label = 'Indicadores', className }: MetricStripProps) {
  return (
    <section
      role="group"
      aria-label={label}
      className={cn(
        'grid grid-cols-1 gap-y-3 overflow-hidden rounded-panel border border-border bg-surface px-4 py-2 shadow-xs sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] lg:gap-y-0',
        className,
      )}
    >
      {children}
    </section>
  );
}
