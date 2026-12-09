import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

const markVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-control bg-brand text-brand-foreground',
  {
    variants: {
      /** Tamaño del símbolo: sm, default o lg (predeterminado: default). */
      size: {
        sm: 'size-7 [&>svg]:size-4',
        default: 'size-8 [&>svg]:size-5',
        lg: 'size-12 [&>svg]:size-7',
      },
    },
    defaultVariants: { size: 'default' },
  },
);

/** Propiedades del símbolo de marca. */
export interface BrandMarkProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'>, VariantProps<typeof markVariants> {
  /** Muestra el nombre “OPTIMUS-THY” junto al símbolo; predeterminado: `true`. Sin él, el símbolo lleva nombre accesible. */
  showWordmark?: boolean;
  /** Línea secundaria bajo el wordmark, por ejemplo el rol activo. */
  subtitle?: string | undefined;
}

/**
 * ## Cuándo usarlo
 * Para identificar visualmente la marca con su símbolo y, de forma predeterminada, el nombre.
 * ## Cuándo no usarlo
 * No lo uses para sustituir una etiqueta de navegación o presentar el logotipo en otros colores.
 * ## Anatomía
 * - Símbolo SVG y, si `showWordmark` es verdadero, el texto OPTIMUS-THY.
 * ## Accesibilidad
 * Con el nombre visible, el símbolo se oculta con `aria-hidden`; sin él, tiene `role="img"` y `aria-label="OPTIMUS-THY"`. No es interactivo ni recibe foco.
 * ## Responsive
 * No tiene breakpoints; el símbolo mantiene el tamaño elegido (`sm`, `default` o `lg`) a 360, 768 y 1366 px, y el conjunto conserva su disposición en línea.
 */
export function BrandMark({
  size,
  showWordmark = true,
  subtitle,
  className,
  ...props
}: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)} {...props}>
      <span
        className={markVariants({ size })}
        {...(showWordmark ? { 'aria-hidden': true } : { role: 'img', 'aria-label': 'OPTIMUS-THY' })}
      >
        <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <path d="M8.3 2.9C5.9 1.7 4.5 5.2 3.7 9.4C2.8 13.6 1.9 18.2 3.6 23.0C4.9 26.8 8.0 29.3 11.2 27.8C13.5 26.7 14.6 23.5 14.5 20.1C15.5 19.6 16.5 19.6 17.5 20.1C17.4 23.5 18.5 26.7 20.8 27.8C24 29.3 27.1 26.8 28.4 23C30.1 18.2 29.2 13.6 28.3 9.4C27.5 5.2 26.1 1.7 23.7 2.9C21.2 4.2 21.4 9.2 19.7 12.2C18.8 13.9 17.8 15.1 16 15.1C14.2 15.1 13.2 13.9 12.3 12.2C10.6 9.2 10.8 4.2 8.3 2.9Z" />
        </svg>
      </span>
      {showWordmark ? (
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-semibold tracking-tight text-current">OPTIMUS-THY</span>
          {subtitle ? (
            <span className="truncate text-caption font-normal text-current opacity-70">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
