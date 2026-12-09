import { Activity, FileText, ScanLine } from 'lucide-react';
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
  const documentos = cantidad(caso?.documentos, cargandoCaso, errorCaso);
  const inferencias = cantidad(cantidadResultados, cargandoResultados, errorResultados);

  const conteos = [
    {
      clave: 'ecografias',
      etiqueta: 'Ecografías',
      detalle: 'Estudios cargados',
      valor: imagenes,
      icono: ScanLine,
    },
    {
      clave: 'documentos',
      etiqueta: 'Documentos',
      detalle: 'Adjuntos clínicos',
      valor: documentos,
      icono: FileText,
    },
    {
      clave: 'analisis',
      etiqueta: 'Análisis realizados',
      detalle: 'Inferencias del caso',
      valor: inferencias,
      icono: Activity,
    },
  ];

  return (
    <section aria-label="Resumen del caso" className="rounded-card border border-border bg-surface">
      <dl className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {conteos.map((conteo) => {
          const Icono = conteo.icono;
          return (
            <div key={conteo.clave} className="flex min-w-0 flex-col gap-1 px-4 py-3">
              <dt className="flex items-center gap-1.5 text-small text-muted-foreground">
                <Icono aria-hidden="true" className="size-3.5" />
                {conteo.etiqueta}
              </dt>
              <dd className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-lg font-semibold tabular-nums text-foreground">
                  {conteo.valor}
                </span>
                <span className="text-small text-muted-foreground">{conteo.detalle}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
