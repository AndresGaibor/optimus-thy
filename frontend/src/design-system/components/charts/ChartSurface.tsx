import { useRef, useState, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { SegmentedControl, type SegmentedControlOption } from '../molecules/SegmentedControl';

export interface ChartSurfaceProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** Tabla equivalente a los datos del gráfico. */
  table?: ReactNode;
  /** Nombre accesible del selector de vista; por defecto se deriva del título. */
  viewLabel?: string;
  footer?: ReactNode;
  className?: string;
}

type Vista = 'grafico' | 'tabla';

const VISTAS = [
  { value: 'grafico', label: 'Gráfico' },
  { value: 'tabla', label: 'Tabla' },
] as const satisfies readonly SegmentedControlOption<Vista>[];

/**
 * ## Cuándo usarlo
 * Para presentar una visualización con título, alcance, acciones y datos equivalentes.
 * ## Cuándo no usarlo
 * No para métricas sueltas; usa `MetricCard` o `MetricStrip`.
 * ## Anatomía
 * Encabezado con título, descripción, acciones y selector Gráfico / Tabla cuando hay tabla; solo se renderiza la vista activa y la tabla se desplaza dentro de su propia región. Al alternar con puntero, el cuerpo entra con un fundido y un desplazamiento vertical breve; con teclado o movimiento reducido el cambio es directo.
 * ## Accesibilidad
 * El título es `h2`; el selector es un grupo de botones con `aria-pressed` y nombre propio. La tabla tiene `caption` y vive en una región con nombre que se desplaza con teclado. La vista elegida se conserva al cambiar los datos.
 * ## Responsive
 * El encabezado se apila en pantallas estrechas y las acciones pasan debajo del título.
 */
export function ChartSurface({
  title,
  description,
  actions,
  children,
  table,
  viewLabel,
  footer,
  className,
}: ChartSurfaceProps) {
  const [seleccion, setSeleccion] = useState<{ vista: Vista; animar: boolean }>({
    vista: 'grafico',
    animar: false,
  });
  const interaccion = useRef<'puntero' | null>(null);
  const { vista, animar } = seleccion;
  const conmutable = table !== undefined;
  const mostrarTabla = conmutable && vista === 'tabla';
  const nombre = typeof title === 'string' ? title : 'datos';
  const cambiarVista = (siguiente: Vista) => {
    const animarCambio = interaccion.current === 'puntero';
    interaccion.current = null;
    setSeleccion({ vista: siguiente, animar: animarCambio });
  };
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
            <div className="mt-0.5 text-small text-muted-foreground">{description}</div>
          ) : null}
        </div>
        {actions || conmutable ? (
          <div
            className="flex shrink-0 flex-wrap items-center gap-2"
            onPointerDownCapture={() => {
              interaccion.current = 'puntero';
            }}
            onKeyDownCapture={() => {
              interaccion.current = null;
            }}
          >
            {actions}
            {conmutable ? (
              <SegmentedControl
                label={viewLabel ?? `Vista de ${nombre}`}
                options={VISTAS}
                value={vista}
                onChange={cambiarVista}
              />
            ) : null}
          </div>
        ) : null}
      </header>
      <div
        key={vista}
        className={cn(
          'min-w-0 flex-1 px-3 py-3 sm:px-4',
          animar &&
            'motion-safe:translate-y-0 motion-safe:starting:translate-y-1 motion-safe:starting:opacity-50 motion-safe:transition-[opacity,translate] motion-safe:duration-base motion-safe:ease-emphasized',
        )}
      >
        {mostrarTabla ? (
          <div
            role="region"
            aria-label={`Tabla de ${nombre}`}
            tabIndex={0}
            className="max-h-72 overflow-auto rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {table}
          </div>
        ) : (
          children
        )}
      </div>
      {footer ? (
        <p className="border-t border-border-subtle px-4 py-2.5 text-caption text-muted-foreground">
          {footer}
        </p>
      ) : null}
    </section>
  );
}
