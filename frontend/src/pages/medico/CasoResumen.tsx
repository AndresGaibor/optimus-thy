import type { CasoDetalle } from '../../api/casos';

interface CasoResumenProps {
  caso: CasoDetalle | null;
  cargandoCaso: boolean;
  errorCaso: string | null;
  cantidadResultados: number;
  cargandoResultados: boolean;
  errorResultados: string | null;
}

function cantidad(
  valor: number | undefined,
  cargando: boolean,
  error: string | null,
): { texto: string; disponible: boolean } {
  if (error) return { texto: 'No disponible', disponible: false };
  if (cargando || valor === undefined) return { texto: '—', disponible: false };
  return { texto: String(valor), disponible: true };
}

/** Conteos reales del caso, en una banda compacta. */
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

  return (
    <section
      aria-label="Resumen del caso"
      className="rounded-card border border-border bg-surface px-4 py-3"
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-border">
        <div className="flex flex-col gap-1 sm:px-4 sm:first:pl-0">
          <dt className="text-small text-muted-foreground">Ecografías</dt>
          <dd className="text-2xl font-semibold text-foreground">{imagenes.texto}</dd>
        </div>
        <div className="flex flex-col gap-1 sm:px-4">
          <dt className="text-small text-muted-foreground">Documentos</dt>
          <dd className="text-2xl font-semibold text-foreground">{documentos.texto}</dd>
        </div>
        <div className="flex flex-col gap-1 sm:px-4 sm:last:pr-0">
          <dt className="text-small text-muted-foreground">Análisis realizados</dt>
          <dd className="text-2xl font-semibold text-foreground">{inferencias.texto}</dd>
        </div>
      </dl>
    </section>
  );
}
