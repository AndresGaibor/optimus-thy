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
 * Grupo con nombre y un botón de texto por opción; la opción activa usa la variante principal.
 * ## Accesibilidad
 * `role="group"` con nombre; cada botón es nativo con `aria-pressed` exclusivo, de modo que Tab, Enter y Espacio funcionan y el foco no se pierde al cambiar de opción.
 * ## Responsive
 * Los botones conservan su altura y el grupo se envuelve con el contenedor cuando no cabe.
 */
export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex rounded-control border border-border bg-surface p-0.5', className)}
    >
      {options.map((opcion) => (
        <Button
          key={opcion.value}
          type="button"
          size="sm"
          variant={opcion.value === value ? 'default' : 'ghost'}
          aria-pressed={opcion.value === value}
          onClick={() => onChange(opcion.value)}
          className="min-h-8 px-2.5 text-small"
        >
          {opcion.label}
        </Button>
      ))}
    </div>
  );
}
