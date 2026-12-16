import { Activity, ScanLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { CasoDetalle } from '../../api/casos';

interface CasoResumenProps {
  caso: CasoDetalle | null;
  cargandoCaso: boolean;
  errorCaso: string | null;
  cantidadResultados: number;
  cargandoResultados: boolean;
  errorResultados: string | null;
}

function cantidad(valor: number | undefined, cargando: boolean, error: string | null): string {
  if (error) return 'No disponible';
  if (cargando || valor === undefined) return '—';
  return String(valor);
}

/**
 * Conteos reales del caso en una sola banda compacta.
 *
 * Sustituye a la banda de tarjetas: los tres conteos se leen de un vistazo y no
 * repiten la altura de un `MetricStrip` antes de la navegación local.
 */
export function CasoResumen({
  caso,
  cargandoCaso,
  errorCaso,
  cantidadResultados,
  cargandoResultados,
  errorResultados,
}: CasoResumenProps) {
  const imagenes = cantidad(caso?.imagenes, cargandoCaso, errorCaso);
  const inferencias = cantidad(cantidadResultados, cargandoResultados, errorResultados);

  const conteos = [
    {
      clave: 'ecografias',
      etiqueta: `${imagenes} ecografías`,
      titulo: 'Ecografías',
      icono: ScanLine,
      href: caso?.id ? `/medico/casos/${encodeURIComponent(caso.id)}?tab=ecografias` : null,
    },
    {
      clave: 'analisis',
      etiqueta: `${inferencias} análisis`,
      titulo: 'Análisis',
      icono: Activity,
      href: caso?.id ? `/medico/casos/${encodeURIComponent(caso.id)}?tab=resultados` : null,
    },
  ];

  return (
    <section aria-label="Resumen del caso" className="rounded-card border border-border bg-surface">
      <dl className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        {conteos.map((conteo) => {
          const Icono = conteo.icono;
          return (
            <div key={conteo.clave} className="flex min-w-0 flex-col gap-1 px-4 py-3">
              <dt className="flex items-center gap-1.5 text-small text-muted-foreground">
                <Icono aria-hidden="true" className="size-3.5" />
                {conteo.titulo}
              </dt>
              <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                {conteo.href ? (
                  <Link
                    className="text-lg font-semibold tabular-nums text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    to={conteo.href}
                  >
                    {conteo.etiqueta}
                  </Link>
                ) : (
                  <span className="text-lg font-semibold tabular-nums text-foreground">
                    {conteo.etiqueta}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
