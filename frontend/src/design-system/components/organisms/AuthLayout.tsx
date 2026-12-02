import { cva, type VariantProps } from 'class-variance-authority';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { BrandMark } from '../atoms/BrandMark';

const panelVariants = cva('flex w-full flex-col', {
  variants: {
    width: {
      default: 'max-w-(--width-auth-form)',
      lg: 'max-w-5xl',
    },
  },
  defaultVariants: { width: 'default' },
});

export interface AuthLayoutProps extends VariantProps<typeof panelVariants> {
  /** Título principal de la pantalla; se renderiza como único `h1` visible. */
  title: ReactNode;
  /** Texto secundario del pie; por defecto, «Sistema de Gestión de Datos Clínicos». */
  subtitle?: ReactNode;
  /** Descripción opcional bajo el título. */
  description?: ReactNode;
  /** Formulario o contenido principal. */
  children: ReactNode;
  /** Pie bajo el contenido; sustituye al subtítulo cuando se indica. */
  footer?: ReactNode;
  /** Cabecera opcional sobre la composición (p. ej. `PublicNav`). */
  header?: ReactNode;
  /** Enlace o acción discreta sobre el título (p. ej. volver al inicio). */
  topAction?: ReactNode;
  /** Icono o superficie breve antes del título, con espaciado propio. */
  icon?: ReactNode;
  /** Ancho del panel: `default` (formulario) o `lg` (contenido amplio sin ilustración). */
  width?: 'default' | 'lg' | null;
  /** Clases adicionales para el contenedor de página. */
  className?: string;
}

/**
 * ## Cuándo usarlo
 * Para las pantallas públicas de acceso, segundo factor y recuperación de contraseña.
 * ## Cuándo no usarlo
 * No lo uses como marco de páginas autenticadas ni para administrar la sesión.
 * ## Anatomía
 * Cabecera opcional; panel editorial con marca, ilustración y texto a la izquierda; columna de
 * acceso con acción superior, título, descripción, contenido y pie a la derecha.
 * ## Accesibilidad
 * Incluye un `<main>` y un único `h1` visible. La ilustración es decorativa (`alt=""`) y el
 * contenido conserva el teclado, las etiquetas y los estados propios de sus controles.
 * ## Responsive
 * Desde 1024 px muestra dos paneles (53/47). Por debajo oculta la ilustración, muestra la marca
 * sobre el formulario y permite el desplazamiento vertical sin altura fija.
 */
export function AuthLayout({
  title,
  subtitle = 'Sistema de Gestión de Datos Clínicos',
  description,
  children,
  footer,
  header,
  topAction,
  icon,
  width,
  className,
}: AuthLayoutProps) {
  const amplio = width === 'lg';
  const encabezado = useRef<HTMLHeadingElement>(null);
  const tituloAnterior = useRef<ReactNode>(title);
  const alturaPanel = header ? 'min-h-0' : 'min-h-dvh';

  useEffect(() => {
    if (tituloAnterior.current !== title) encabezado.current?.focus();
    tituloAnterior.current = title;
  }, [title]);

  return (
    <div className={cn('flex min-h-dvh flex-col bg-background text-foreground', className)}>
      {header}
      <main className={cn('flex flex-1', !amplio && 'lg:grid lg:grid-cols-[53fr_47fr]')}>
        {amplio ? null : (
          <aside className="hidden flex-col justify-between bg-auth-hero-surface px-10 py-10 [--foreground:var(--primitive-petrol-ink)] [--color-foreground:var(--primitive-petrol-ink)] lg:flex xl:px-12 xl:py-12">
            <BrandMark className="[&>span:first-child]:size-10 [&>span:first-child>svg]:size-6 [&>span:last-child>span:first-child]:text-base" />
            <div className="flex min-h-0 flex-1 items-center justify-center py-6">
              <img
                src="/images/thyroid-auth-hero.webp"
                alt=""
                width={1122}
                height={1402}
                loading="lazy"
                decoding="async"
                className="h-auto max-h-[min(66vh,41rem)] w-auto max-w-full object-contain [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,transparent,black_10%,black_90%,transparent),linear-gradient(to_right,transparent,black_10%,black_90%,transparent)] [-webkit-mask-composite:source-in]"
              />
            </div>
            <div className="max-w-md">
              <p className="text-3xl font-semibold leading-tight tracking-tight text-foreground">
                Precisión clínica.
                <br />
                Información que conecta.
              </p>
              <p className="mt-3 text-body text-foreground/80">
                Gestión de datos clínicos e investigación tiroidea.
              </p>
            </div>
          </aside>
        )}
        <section
          className={cn(
            'flex w-full flex-1 flex-col px-6 py-8 sm:px-8 lg:px-12 xl:px-16',
            alturaPanel,
            amplio && 'mx-auto w-full',
          )}
        >
          <div className={cn('mx-auto flex w-full flex-1 flex-col', panelVariants({ width }))}>
            <div className={cn('mb-8', !amplio && 'lg:hidden')}>
              <BrandMark />
            </div>
            <div className="flex flex-1 flex-col justify-start lg:justify-center">
              {topAction ? <div className="mb-8">{topAction}</div> : null}
              {icon ? <div className="mb-6">{icon}</div> : null}
              <header>
                <h1
                  ref={encabezado}
                  tabIndex={-1}
                  className="text-auth-title font-semibold tracking-tight text-foreground outline-none"
                >
                  {title}
                </h1>
                {description ? (
                  <p className="mt-2 text-body leading-[1.375rem] text-muted-foreground">
                    {description}
                  </p>
                ) : null}
              </header>
              <div className="mt-8">{children}</div>
            </div>
            <footer className="mt-8 border-t border-border-subtle pt-4 text-caption text-muted-foreground">
              {footer ?? subtitle}
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
