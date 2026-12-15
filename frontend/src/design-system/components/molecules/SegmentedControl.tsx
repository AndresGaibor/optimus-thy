import { Button } from '../atoms/Button';
import { cn } from '../../lib/cn';

export interface SegmentedControlOption<T extends string | number> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string | number> {
  /** Nombre accesible del grupo; debe indicar qué se está eligiendo. */
  label: string;
  options: readonly SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Grupo de botones de elección exclusiva, por ejemplo período o vista.
 *
 * ## Cuándo usarlo
 * Para alternar entre dos a cuatro opciones que cambian lo que se muestra en la misma región.
 * ## Cuándo no usarlo
 * No para navegar entre páginas ni para acciones; tampoco con más de cuatro opciones.
 * ## Anatomía
 * Pista con una placa común que se desliza hasta la opción activa; cada opción es un botón de texto.
 * ## Accesibilidad
 * `role="group"` con nombre; cada botón es nativo con `aria-pressed` exclusivo, de modo que Tab, Enter y Espacio funcionan y el foco no se pierde al cambiar de opción. La placa es decorativa y el foco queda por encima de ella.
 * ## Responsive
 * Los botones comparten ancho y altura; si el grupo no cabe del todo, la pista se desplaza horizontalmente sin desbordar la página.
 */
export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const indiceActivo = options.findIndex((opcion) => opcion.value === value);
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-control border border-border bg-surface p-0.5',
        className,
      )}
    >
      <div
        className={cn(
          'relative inline-grid grid-flow-col auto-cols-fr',
          '[&:has(:focus-visible)_[data-placa]]:transition-none',
          '[&:has(:focus-visible)_[data-etiqueta]]:scale-100',
        )}
      >
        {indiceActivo >= 0 ? (
          <span
            aria-hidden="true"
            data-placa
            className={cn(
              'pointer-events-none absolute inset-y-0 left-0 rounded-control border-b-2 border-primary bg-border-subtle',
              'motion-safe:transition-transform motion-safe:duration-base motion-safe:ease-emphasized',
            )}
            style={{
              width: `${100 / options.length}%`,
              transform: `translateX(${indiceActivo * 100}%)`,
            }}
          />
        ) : null}
        {options.map((opcion) => {
          const seleccionado = opcion.value === value;
          return (
            <Button
              key={opcion.value}
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={seleccionado}
              onClick={() => onChange(opcion.value)}
              className={cn(
                'group/opcion relative z-0 inline-grid min-h-8 place-items-center rounded-control px-2.5 text-small text-foreground',
                'hover:bg-transparent pointer-fine:hover:bg-border-subtle',
                'focus-visible:z-10 focus-visible:outline-offset-0',
              )}
            >
              <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-semibold">
                {opcion.label}
              </span>
              <span
                data-etiqueta
                className={cn(
                  'col-start-1 row-start-1 whitespace-nowrap',
                  seleccionado ? 'font-semibold' : 'font-normal',
                  'motion-safe:transition-transform motion-safe:duration-fast',
                  'motion-safe:group-active/opcion:scale-95',
                )}
              >
                {opcion.label}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
