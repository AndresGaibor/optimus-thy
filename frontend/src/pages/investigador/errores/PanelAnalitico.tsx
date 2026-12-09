import type { AgregadosErrores, Errores } from '../../../api/errores';
import { Button } from '../../../design-system/components/atoms/Button';
import { Spinner } from '../../../design-system/components/atoms/Spinner';
import { MetricCard, MetricStrip } from '../../../design-system/components/charts/MetricCards';
import {
  DonutChart,
  HorizontalBarChart,
  TimeSeriesChart,
} from '../../../design-system/components/charts/SeriesCharts';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero, formatearPorcentaje, proporcion } from '../formato';

export interface PanelAnaliticoProps {
  datos: Errores;
  agregados: AgregadosErrores | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
}

function etiquetaPeriodo(periodo: string): string {
  const fecha = new Date(`${periodo}-01T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return periodo;
  return new Intl.DateTimeFormat('es-EC', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(fecha);
}

/** Indicadores y distribuciones calculados por el servidor sobre todos los errores. */
export function PanelAnalitico({
  datos,
  agregados,
  cargando,
  error,
  onReintentar,
}: PanelAnaliticoProps) {
  const total = agregados?.total ?? datos.total;
  const falsosPositivos = agregados?.falsos_positivos ?? datos.falsos_positivos;
  const falsosNegativos = agregados?.falsos_negativos ?? datos.falsos_negativos;
  const porModelo = (agregados?.por_modelo ?? []).map((grupo) => ({
    label: `${grupo.nombre} ${versionMostrada(grupo.version)}`,
    value: grupo.total,
  }));
  const porPeriodo = (agregados?.por_periodo ?? []).map((punto) => ({
    label: etiquetaPeriodo(punto.periodo),
    value: punto.total,
  }));
  const unicoPeriodo = porPeriodo.length === 1 ? porPeriodo[0] : null;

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

      <MetricStrip label="Totales de discrepancias frente a la referencia">
        <MetricCard
          label="Discrepancias registradas"
          value={formatearNumero(total)}
          detail="falsos positivos y negativos"
        />
        <MetricCard
          label="Falsos positivos"
          value={formatearNumero(falsosPositivos)}
          detail={`${formatearPorcentaje(proporcion(falsosPositivos, total))} del total`}
        />
        <MetricCard
          label="Falsos negativos"
          value={formatearNumero(falsosNegativos)}
          detail={`${formatearPorcentaje(proporcion(falsosNegativos, total))} del total`}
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
          <HorizontalBarChart
            title="Discrepancias por modelo"
            description={`Conteo sobre ${formatearNumero(total)} discrepancias frente a la referencia médica, con la versión que produjo cada predicción.`}
            data={porModelo}
            seriesName="Errores"
            maxItems={6}
            height={240}
            {...(agregados.por_modelo.length > 6
              ? {
                  footer: `Se muestran los 6 modelos con más errores de ${agregados.por_modelo.length}.`,
                }
              : {})}
          />
          <DonutChart
            title="Categorías de discrepancia"
            description="Falsos positivos y negativos frente a la referencia médica registrada; no son diagnósticos validados."
            data={[
              { label: 'Falsos positivos', value: falsosPositivos },
              { label: 'Falsos negativos', value: falsosNegativos },
            ]}
            centerLabel="errores"
            centerValue={formatearNumero(total)}
            height={240}
          />
        </div>
      ) : null}

      {agregados && !cargando && !error && unicoPeriodo ? (
        <section
          aria-labelledby="errores-periodo-unico"
          className="rounded-card border border-border bg-surface-subtle p-4"
        >
          <h3 id="errores-periodo-unico" className="text-sm font-semibold text-foreground">
            Un único período con datos
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {unicoPeriodo.label}: {formatearNumero(unicoPeriodo.value)}{' '}
            {unicoPeriodo.value === 1 ? 'discrepancia' : 'discrepancias'}. No hay una serie temporal
            que comparar en el período filtrado.
          </p>
        </section>
      ) : null}

      {agregados && !cargando && !error && porPeriodo.length > 1 ? (
        <TimeSeriesChart
          title="Evolución mensual de discrepancias"
          description="Discrepancias agrupadas por mes de la predicción; el primer y el último mes dependen del período filtrado."
          data={porPeriodo}
          seriesName="Discrepancias"
          height={220}
        />
      ) : null}
    </section>
  );
}
