import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface DisclosureProps {
  /** Texto del resumen; describe el contenido plegado. */
  title: ReactNode;
  children: ReactNode;
  /** Abierto al montar; predeterminado `false`. */
  defaultOpen?: boolean;
  className?: string;
}

/**
 * Detalle plegable con `details`/`summary` nativos y un chevron propio.
 *
 * ## Cuándo usarlo
 * Para contenido técnico o complementario que no debe competir con el resumen de la pantalla.
 * ## Cuándo no usarlo
 * No para alternar entre datos equivalentes (usa `SegmentedControl`) ni para ocultar información necesaria para decidir.
 * ## Anatomía
 * Superficie con borde; la fila del resumen lleva el título a la izquierda y un `ChevronDown` que gira al abrir.
 * ## Accesibilidad
 * El navegador anuncia y gestiona el estado abierto o cerrado; Enter y Espacio abren desde el resumen, toda la fila es clicable y el foco es visible. El chevron es decorativo (`aria-hidden`). Sin marcador nativo.
 * ## Responsive
 * Ocupa el ancho del contenedor; el título se envuelve y el chevron conserva su tamaño.
 */
export function Disclosure({ title, children, defaultOpen = false, className }: DisclosureProps) {
  return (
    <details
      {...(defaultOpen ? { open: true } : {})}
      className={cn('group rounded-card border border-border bg-surface', className)}
    >
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">{title}</span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="border-t border-border">{children}</div>
    </details>
  );
}
