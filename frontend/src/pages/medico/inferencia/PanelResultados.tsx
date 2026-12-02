import { Link } from 'react-router-dom';
import { Button, Callout, Spinner } from '../../../design-system';
import type { Inferencia } from '../../../api/resultados';

interface PanelResultadosProps {
  /** Inferencias cargadas del caso. */
  resultados: Inferencia[];
  /** Consulta de resultados en curso. */
  cargando: boolean;
  /** Error de la consulta de resultados, si existe. */
  error: string | null;
  /** Caso al que pertenecen los resultados. */
  casoId: string;
  /** Reintenta la carga de resultados. */
  onReintentar: () => void;
}

/** Acceso compacto a los resultados reales del caso; el detalle vive en CasoPage. */
export function PanelResultados({
  resultados,
  cargando,
  error,
  casoId,
  onReintentar,
}: PanelResultadosProps) {
  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:p-5"
      aria-labelledby="resultados-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="resultados-title" className="text-lg font-semibold text-foreground">
            Resultados del caso
          </h2>
          {cargando ? (
            <Spinner size="sm" label="Cargando resultados" />
          ) : error ? null : (
            <p className="text-small text-muted-foreground">
              {resultados.length === 0
                ? 'Sin inferencias cargadas.'
                : resultados.length === 1
                  ? '1 inferencia cargada.'
                  : `${resultados.length} inferencias cargadas.`}
            </p>
          )}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={`/medico/casos/${casoId}?tab=resultados`}>Ver resultados</Link>
        </Button>
      </div>
      {error ? (
        <Callout tone="warning" title="No se pudieron cargar los resultados" role="alert">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}
    </section>
  );
}
