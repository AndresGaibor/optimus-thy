import type { ReactNode } from 'react';
import { cn } from '../../design-system/lib/cn';

export interface RankedBarItem {
  /** Clave estable del elemento. */
  key: string;
  /** Etiqueta o enlace que identifica el elemento. */
  label: ReactNode;
  /** Cantidad exacta que representa la barra. */
  value: number;
  /** Texto secundario opcional (por ejemplo, la última actividad). */
  detail?: ReactNode;
}

export interface RankedBarsProps {
  /** Elementos ordenados de mayor a menor. */
  items: RankedBarItem[];
  /** Título accesible de la figura. */
  caption: string;
  /** Mensaje cuando no hay elementos. */
  emptyLabel?: string;
  /** Clases adicionales de la figura. */
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Para comparar un ranking corto y conservar la cantidad exacta junto a la barra.
 * ## Cuándo no usarlo
 * No para series temporales ni para partes de un total; aquí cada barra se mide contra el máximo.
 * ## Anatomía
 * Figura con título, lista ordenada, número de posición, etiqueta, barra proporcional y cantidad.
 * ## Accesibilidad
 * `figcaption` nombra la figura; cada cantidad se escribe como texto y la barra es decorativa
 * (`aria-hidden`). El enlace de la etiqueta conserva su foco y teclado nativos.
 * ## Responsive
 * Las filas ocupan el ancho disponible; etiqueta y detalle pueden romper línea y la cantidad
 * permanece alineada a la derecha desde 360 px.
 */
export function RankedBars({ items, caption, emptyLabel, className }: RankedBarsProps) {
  const maximo = Math.max(0, ...items.map((item) => item.value));

  return (
    <figure className={cn('flex flex-col gap-3', className)}>
      <figcaption className="sr-only">{caption}</figcaption>
      {items.length === 0 ? (
        <p className="text-small text-muted-foreground">{emptyLabel ?? 'Sin datos.'}</p>
      ) : (
        <ol aria-label={caption} className="flex flex-col gap-3">
          {items.map((item, indice) => {
            const porcentaje = maximo > 0 ? Math.min((item.value / maximo) * 100, 100) : 0;
            return (
              <li
                key={item.key}
                className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-2"
              >
                <span
                  aria-hidden="true"
                  className="pt-0.5 text-right text-caption tabular-nums text-muted-foreground"
                >
                  {indice + 1}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-5 text-foreground">{item.label}</div>
                  <div
                    aria-hidden="true"
                    className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle"
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${porcentaje}%` }}
                    />
                  </div>
                  {item.detail ? (
                    <div className="mt-1 text-caption text-muted-foreground">{item.detail}</div>
                  ) : null}
                </div>
                <span className="pt-0.5 text-right text-sm font-semibold tabular-nums text-foreground">
                  {item.value.toLocaleString('es-EC')}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </figure>
  );
}
