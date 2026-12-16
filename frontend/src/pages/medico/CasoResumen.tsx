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
 * Se integra en el encabezado del caso: los conteos se leen de un vistazo sin
 * repetir la altura de una tarjeta independiente antes de la navegación local.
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
    <section aria-label="Resumen del caso">
      <dl className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {conteos.map((conteo) => {
          const Icono = conteo.icono;
          return (
            <div key={conteo.clave} className="flex min-w-0 items-center gap-2 text-small">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <Icono aria-hidden="true" className="size-3.5" />
                {conteo.titulo}:
              </dt>
              <dd className="min-w-0">
                {conteo.href ? (
                  <Link
                    className="inline-flex min-h-7 items-center font-semibold tabular-nums text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    to={conteo.href}
                  >
                    {conteo.etiqueta}
                  </Link>
                ) : (
                  <span className="font-semibold tabular-nums text-foreground">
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
