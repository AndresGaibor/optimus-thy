import type { ReactNode } from 'react';
import { cn } from '../../design-system';

export interface CorreoServidorSeccionProps {
  /** Título visible de la sección. */
  titulo: string;
  /** Texto secundario que explica la sección. */
  descripcion?: string;
  /** Controles de la sección. */
  children: ReactNode;
  /** Clases del contenedor; se usa para el divisor superior. */
  className?: string;
}

/**
 * Sección de un formulario dentro de una sola tarjeta, con su padding y divisor.
 *
 * ## Cuándo usarlo
 * Para agrupar campos del servidor SMTP bajo un título, separados por una línea de 1 px.
 * ## Cuándo no usarlo
 * No lo uses como tarjeta independiente: toda la sección vive dentro de la misma superficie.
 * ## Anatomía
 * Título, descripción opcional y contenido; el borde superior lo aporta el contenedor.
 * ## Accesibilidad
 * Renderiza una sección con un encabezado de nivel 2; el orden de lectura es el del DOM.
 * ## Responsive
 * Usa 16 px de padding por debajo de 64rem y 24 px desde ahí.
 */
export function CorreoServidorSeccion({
  titulo,
  descripcion,
  children,
  className,
}: CorreoServidorSeccionProps) {
  return (
    <section className={cn('p-4 lg:p-6', className)}>
      <div className="mb-4 flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
        {descripcion ? <p className="text-sm text-muted-foreground">{descripcion}</p> : null}
      </div>
      {children}
    </section>
  );
}
