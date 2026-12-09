import { Link } from 'react-router-dom';
import { Badge, Button, Callout, Spinner } from '../../../design-system';
import type { Inferencia } from '../../../api/resultados';
import {
  clasificarResultado,
  etiquetaPrediccion,
  formatearProbabilidad,
  partesFechaHora,
} from '../resultadosFormato';

interface ResumenResultadoProps {
  /** Inferencias cargadas del caso, la más reciente primero. */
  resultados: Inferencia[];
  /** Ecografía elegida; el resumen muestra su último análisis. */
  imagenId: string | null;
  /** Consulta de resultados en curso. */
  cargando: boolean;
  /** Error de la consulta de resultados, si existe. */
  error: string | null;
  /** Caso al que pertenecen los resultados. */
  casoId: string;
  /** Reintenta la carga de resultados. */
  onReintentar: () => void;
}

/** Lo que el médico necesita al terminar: la conclusión del modelo y cómo seguir. */
export function ResumenResultado({
  resultados,
  imagenId,
  cargando,
  error,
  casoId,
  onReintentar,
}: ResumenResultadoProps) {
  const inferencia = imagenId === null ? null : resultados.find((r) => r.imagen_id === imagenId);
  const global = inferencia ? clasificarResultado(inferencia.resultado) : null;

  // Sin análisis que mostrar no hay panel: el estado vacío no aporta nada al médico.
  if (!cargando && !error && !inferencia) return null;

  return (
    <section
      className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4"
      aria-labelledby="resumen-resultado"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id="resumen-resultado" className="text-title font-semibold text-foreground">
          Resultado del análisis
        </h2>
        {inferencia ? (
          <span className="text-caption text-muted-foreground">
            {partesFechaHora(inferencia.creado_en).completa}
          </span>
        ) : null}
      </div>
      {cargando ? <Spinner size="sm" label="Cargando resultados" /> : null}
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
      {!error && inferencia && global ? (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone={global.tono}>{etiquetaPrediccion(inferencia.resultado)}</Badge>
            <span className="text-small text-muted-foreground">
              {inferencia.nodulos.length === 0
                ? 'Ningún nódulo detectado'
                : `${inferencia.nodulos.length} ${inferencia.nodulos.length === 1 ? 'nódulo detectado' : 'nódulos detectados'}`}
            </span>
          </div>
          <p className="text-small text-muted-foreground">
            Puntuación de clasificación: {formatearProbabilidad(inferencia.confianza)}. Es la
            probabilidad de la clase ganadora; no está calibrada y no es riesgo clínico.
          </p>
          {inferencia.nodulos.length > 0 ? (
            <ul className="flex flex-col gap-1 text-sm" aria-label="Nódulos detectados">
              {inferencia.nodulos.map((nodulo) => (
                <li key={nodulo.indice} className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium text-foreground">
                    Nódulo {nodulo.indice} · {clasificarResultado(nodulo.clase).texto}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    Benigno {formatearProbabilidad(nodulo.probabilidad_benigno)} · Maligno{' '}
                    {formatearProbabilidad(nodulo.probabilidad_maligno)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-caption text-muted-foreground">
            Apoyo a la revisión profesional; no constituye un diagnóstico.
          </p>
          <Button asChild className="self-start" variant="outline" size="sm">
            <Link to={`/medico/casos/${casoId}?tab=resultados&inferencia=${inferencia.id}`}>
              Ver resultado completo y conclusión
            </Link>
          </Button>
        </>
      ) : null}
    </section>
  );
}
