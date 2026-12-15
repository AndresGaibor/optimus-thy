import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface RankedBarItem {
  /** Clave estable; no debe depender de la etiqueta visible. */
  key: string;
  label: ReactNode;
  /** Valor ya formateado, siempre visible. */
  value: string;
  /** Texto secundario a la derecha del valor, por ejemplo un porcentaje. */
  secondary?: string;
  /** Texto bajo la etiqueta, por ejemplo el código original. */
  detail?: ReactNode;
  /** Longitud de la barra, de 0 a 100. */
  percent: number;
}

export interface RankedBarListProps {
  /** Nombre accesible de la lista. */
  label: string;
  items: readonly RankedBarItem[];
  className?: string;
}

/**
 * Lista ordenada de categorías con barra proporcional y cifras siempre visibles.
 *
 * ## Cuándo usarlo
 * Para comparar categorías nominales ordenadas por volumen, con etiquetas largas que no caben en un eje.
 * ## Cuándo no usarlo
 * No para series temporales ni para más de unas veinte categorías.
 * ## Anatomía
 * Lista donde cada fila muestra etiqueta, valor, dato secundario y una barra relativa; la barra es decorativa.
 * ## Accesibilidad
 * Es una lista semántica con nombre; los números están en texto, no solo en la barra, que es `aria-hidden`.
 * ## Responsive
 * Las etiquetas se envuelven en varias líneas sin solaparse con los valores.
 */
export function RankedBarList({ label, items, className }: RankedBarListProps) {
  return (
    <ul aria-label={label} className={cn('flex flex-col gap-3', className)}>
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-small text-foreground">{item.label}</div>
              {item.detail ? (
                <div className="text-caption text-muted-foreground">{item.detail}</div>
              ) : null}
            </div>
            <div className="flex shrink-0 items-baseline gap-2 tabular-nums">
              <span className="text-small font-semibold text-foreground">{item.value}</span>
              {item.secondary ? (
                <span className="w-14 text-right text-caption text-muted-foreground">
                  {item.secondary}
                </span>
              ) : null}
            </div>
          </div>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-border-subtle">
            <div
              className="h-full rounded-full bg-chart-1"
              style={{ width: `${Math.min(100, Math.max(0, item.percent))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
