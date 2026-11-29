import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

/** Propiedades de la superficie de datos compartida. */
export interface DataPanelProps {
  /** Zona superior opcional; recibe su propio padding y divisor. */
  filters?: ReactNode | undefined;
  /** Contenido principal, normalmente una tabla. */
  children: ReactNode;
  /** Zona inferior opcional; recibe padding horizontal y divisor. */
  footer?: ReactNode | undefined;
  /** Clases adicionales de la superficie. */
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Para agrupar filtros, una tabla y su pie en una sola superficie de datos.
 * ## Cuándo no usarlo
 * No lo uses como tarjeta genérica ni como sustituto de una tabla con acciones propias.
 * ## Anatomía
 * - Superficie exterior con borde y radio.
 * - Zona de filtros opcional, con padding y divisor inferior.
 * - Contenido principal sin padding exterior.
 * - Pie opcional con altura mínima, padding horizontal y divisor superior.
 * ## Accesibilidad
 * No añade roles ni landmarks: conserva la semántica de la tabla y de los controles que recibe. No recorta el foco ni los menús porque no aplica `overflow-hidden`.
 * ## Responsive
 * Ocupa el ancho disponible; las zonas conservan su padding a 360, 768 y 1366 px y la tabla decide su propio desplazamiento.
 */
export function DataPanel({ filters, children, footer, className }: DataPanelProps) {
  return (
    <section className={cn('rounded-card border border-border bg-surface', className)}>
      {filters ? <div className="border-b border-border p-4">{filters}</div> : null}
      <div>{children}</div>
      {footer ? (
        <div className="flex min-h-10 items-center border-t border-border px-4">{footer}</div>
      ) : null}
    </section>
  );
}
