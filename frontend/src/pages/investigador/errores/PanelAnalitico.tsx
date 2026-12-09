import type { Errores } from '../../../api/errores';
import { Spinner } from '../../../design-system/components/atoms/Spinner';
import { MetricCard, MetricStrip } from '../../../design-system/components/charts/MetricCards';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { Button } from '../../../design-system/components/atoms/Button';
import { Progress } from '../../../design-system/components/atoms/Progress';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero, formatearPorcentaje, proporcion } from '../formato';
import type { AgregadosErrores } from './agregados';

export interface PanelAnaliticoProps {
  datos: Errores;
  agregados: AgregadosErrores | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
}

/** Indicadores y distribuciones calculados sobre todos los errores filtrados. */
export function PanelAnalitico({
  datos,
  agregados,
  cargando,
  error,
  onReintentar,
}: PanelAnaliticoProps) {
  const maxModelo = Math.max(1, ...(agregados?.porModelo.map((grupo) => grupo.total) ?? [0]));
  const maxMes = Math.max(1, ...(agregados?.porMes.map((punto) => punto.total) ?? [0]));
  const maxConfianza = Math.max(
    1,
    ...(agregados?.porConfianza.map((bin) => bin.falsosPositivos + bin.falsosNegativos) ?? [0]),
  );

  return (
    <section aria-labelledby="analitica-errores" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="analitica-errores" className="text-lg font-semibold text-foreground">
          Análisis del período
        </h2>
        <p className="text-xs text-muted-foreground">
          Todos los casos filtrados, no solo la página visible.
        </p>
      </div>

      <MetricStrip label="Totales por categoría de error">
        <MetricCard
          label="Errores registrados"
          value={formatearNumero(datos.total)}
          detail="falsos positivos y negativos"
        />
        <MetricCard
          label="Falsos positivos"
          value={formatearNumero(datos.falsos_positivos)}
          detail={`${formatearPorcentaje(
            proporcion(datos.falsos_positivos, datos.total),
          )} del total`}
        />
        <MetricCard
          label="Falsos negativos"
          value={formatearNumero(datos.falsos_negativos)}
          detail={`${formatearPorcentaje(
            proporcion(datos.falsos_negativos, datos.total),
          )} del total`}
        />
      </MetricStrip>

      {cargando ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner size="sm" label="Calculando distribuciones" />
          Calculando distribuciones sobre todos los casos…
        </div>
      ) : null}

      {error ? (
        <Callout tone="warning" role="alert" title="Distribuciones no disponibles">
          {error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {agregados && !cargando && !error ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="errores-modelo" className="space-y-3">
            <div>
              <h3 id="errores-modelo" className="text-sm font-semibold text-foreground">
                Distribución por modelo
              </h3>
              <p className="text-xs text-muted-foreground">
                Conteo sobre {formatearNumero(datos.total)} errores filtrados.
              </p>
            </div>
            <ul className="space-y-3">
              {agregados.porModelo.map((grupo) => (
                <li key={grupo.id} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span>
                      {grupo.nombre}{' '}
                      <span className="text-xs text-muted-foreground">
                        {versionMostrada(grupo.version)}
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatearNumero(grupo.total)} · {formatearNumero(grupo.falsosPositivos)} FP ·{' '}
                      {formatearNumero(grupo.falsosNegativos)} FN
                    </span>
                  </div>
                  <Progress
                    label={`${grupo.nombre}: ${formatearNumero(grupo.total)} errores`}
                    value={grupo.total}
                    max={maxModelo}
                    tone="warning"
                  />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="errores-confianza" className="space-y-3">
            <div>
              <h3 id="errores-confianza" className="text-sm font-semibold text-foreground">
                Distribución de puntuaciones
              </h3>
              <p className="text-xs text-muted-foreground">
                {formatearNumero(agregados.conConfianza)} de {formatearNumero(datos.total)} errores
                tienen confianza registrada.
              </p>
            </div>
            {agregados.conConfianza > 0 ? (
              <ul className="space-y-3">
                {agregados.porConfianza.map((bin) => {
                  const total = bin.falsosPositivos + bin.falsosNegativos;
                  return (
                    <li key={bin.rango} className="space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                        <span className="tabular-nums">{bin.rango}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatearNumero(total)} · {formatearNumero(bin.falsosPositivos)} FP ·{' '}
                          {formatearNumero(bin.falsosNegativos)} FN
                        </span>
                      </div>
                      <Progress
                        label={`Confianza ${bin.rango}: ${formatearNumero(total)} errores`}
                        value={total}
                        max={maxConfianza}
                        tone="info"
                      />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No hay errores con puntuación de confianza para graficar.
              </p>
            )}
          </section>
        </div>
      ) : null}

      {agregados && !cargando && !error ? (
        <section aria-labelledby="errores-tiempo" className="space-y-3">
          <div>
            <h3 id="errores-tiempo" className="text-sm font-semibold text-foreground">
              Evolución temporal
            </h3>
            <p className="text-xs text-muted-foreground">
              Errores por mes de la predicción; el primer y el último mes dependen del período
              filtrado.
            </p>
          </div>
          {agregados.porMes.length > 0 ? (
            <ol className="space-y-2">
              {agregados.porMes.map((punto) => (
                <li key={punto.clave} className="space-y-1 sm:flex sm:items-center sm:gap-3">
                  <span className="text-sm capitalize sm:w-32 sm:shrink-0">{punto.etiqueta}</span>
                  <Progress
                    label={`${punto.etiqueta}: ${formatearNumero(punto.total)} errores`}
                    value={punto.total}
                    max={maxMes}
                    tone="danger"
                    className="min-w-0 flex-1"
                  />
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {formatearNumero(punto.total)} · {formatearNumero(punto.falsosPositivos)} FP ·{' '}
                    {formatearNumero(punto.falsosNegativos)} FN
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">
              No hay fechas válidas para reconstruir la evolución.
            </p>
          )}
        </section>
      ) : null}
    </section>
  );
}
