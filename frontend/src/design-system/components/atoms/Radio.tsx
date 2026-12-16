import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

/** Propiedades de la opción nativa; se excluye `type` porque siempre es `radio`. */
export type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * ## Cuándo usarlo
 * Para elegir una única opción dentro de un grupo mutuamente excluyente.
 * ## Cuándo no usarlo
 * Para opciones independientes o acumulativas; usa `Checkbox`.
 * ## Anatomía
 * - Control nativo circular con nombre accesible mediante `Label` o `aria-label`.
 * ## Accesibilidad
 * Conserva teclado, foco visible, estado marcado y `aria-invalid`; el grupo debe compartir
 * nombre mediante `fieldset`/`legend` o `aria-labelledby`.
 * ## Responsive
 * Conserva su tamaño táctil y no declara cambios por viewport.
 */
export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type="radio"
      className={cn(
        'size-4 shrink-0 border border-input bg-background accent-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger',
        className,
      )}
      {...props}
    />
  );
});
