import { cn } from '../../../design-system';
import type { ResumenComparacion } from './agrupacion';

const CIFRA = 'text-[28px] font-semibold leading-none tabular-nums'; // ui-excepcion: cifra de 28 px de la especificación

interface MetricaProps {
  etiqueta: string;
  valor: number;
  tono?: 'neutral' | 'warning';
  className?: string;
}

function Metrica({ etiqueta, valor, tono = 'neutral', className }: MetricaProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1 bg-surface p-4 sm:p-5', className)}>
      <dt className="text-small text-muted-foreground">{etiqueta}</dt>
      <dd className={cn(tono === 'warning' ? 'text-warning' : 'text-foreground', CIFRA)}>
        {valor}
      </dd>
    </div>
  );
}

interface ComparacionResumenProps {
  resumen: ResumenComparacion;
}

/**
 * Banda única con las cifras de la ventana de comparación consultada.
 *
 * ## Cuándo usarlo
 * Sobre la lista de imágenes para resumir cuántos grupos son comparables, coinciden, difieren
 * o quedan sin comparación.
 * ## Cuándo no usarlo
 * No usarlo como panel de estadísticas institucionales ni para sustituir el detalle de cada
 * imagen; las cifras describen solo la ventana recibida.
 * ## Anatomía
 * - Una superficie con borde y cinco métricas `dt`/`dd`: Imágenes, Comparables, Coincidencias,
 *   Discrepancias y Sin comparación.
 * - Nota inferior opcional cuando hay grupos no verificables fuera del cálculo.
 * ## Accesibilidad
 * La región se nombra con `aria-label`; cada cifra usa una lista de descripción semántica. El
 * tono warning de Discrepancias siempre acompaña a la etiqueta visible, nunca es el único canal.
 * ## Responsive
 * En móvil se apilan en dos columnas y la última métrica ocupa el ancho completo; desde `sm`
 * se muestran las cinco columnas con divisores internos de 1 px.
 */
export function ComparacionResumen({ resumen }: ComparacionResumenProps) {
  return (
    <section
      aria-label="Resumen de la comparación"
      className="rounded-card border border-border bg-surface"
    >
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card bg-border sm:grid-cols-5">
        <Metrica etiqueta="Imágenes" valor={resumen.imagenes} />
        <Metrica etiqueta="Comparables" valor={resumen.comparables} />
        <Metrica etiqueta="Coincidencias" valor={resumen.coincidencias} />
        <Metrica etiqueta="Discrepancias" valor={resumen.discrepancias} tono="warning" />
        <Metrica
          etiqueta="Sin comparación"
          valor={resumen.sinComparacion}
          className="col-span-2 sm:col-span-1"
        />
      </dl>
      {resumen.noVerificable > 0 ? (
        <p className="border-t border-border px-4 py-2.5 text-small text-muted-foreground">
          {resumen.noVerificable === 1
            ? '1 grupo no verificable queda fuera de Coincidencias y Discrepancias.'
            : `${resumen.noVerificable} grupos no verificables quedan fuera de Coincidencias y Discrepancias.`}
        </p>
      ) : null}
    </section>
  );
}
