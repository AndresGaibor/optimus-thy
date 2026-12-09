import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../design-system/components/atoms/Button';
import { Skeleton } from '../../design-system/components/atoms/Skeleton';
import { MetricCard, MetricStrip } from '../../design-system/components/charts/MetricCards';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { MetricasNav } from './MetricasNav';
import { ComparativaModelos } from './metricas/ComparativaModelos';
import { DetalleModelo } from './metricas/DetalleModelo';
import { FiltrosMetricas } from './metricas/FiltrosMetricas';
import { FILTROS_METRICAS_VACIOS, type FiltrosMetricas as Filtros } from './metricas/compartidos';
import { denominador, resumenDe } from './metricas/calculos';
import { useMetricas } from './metricas/useMetricas';
import { formatearNumero, formatearPorcentaje } from './formato';

function filtrosDesdeUrl(): Filtros {
  const parametros = new URLSearchParams(window.location.search);
  return { ...FILTROS_METRICAS_VACIOS, cohorte_id: parametros.get('cohorte_id') ?? '' };
}

function quitarCohorteDeUrl(): void {
  const parametros = new URLSearchParams(window.location.search);
  parametros.delete('cohorte_id');
  parametros.delete('cohorte_nombre');
  const consulta = parametros.toString();
  window.history.replaceState(
    null,
    '',
    `${window.location.pathname}${consulta ? `?${consulta}` : ''}${window.location.hash}`,
  );
}

function EsqueletoMetricas() {
  return (
    <section aria-busy="true" className="space-y-4">
      <span role="status" aria-label="Cargando métricas" className="sr-only">
        Cargando métricas
      </span>
      <div aria-hidden="true" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((fila) => (
            <div key={fila} className="rounded-card border border-border bg-surface p-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-7 w-16" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-card border border-border bg-surface p-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      </div>
    </section>
  );
}

/** Dashboard comparativo de métricas de investigación por modelo. */
export function MetricasPage() {
  const [filtros, setFiltros] = useState<Filtros>(filtrosDesdeUrl);
  const [nombreCohorte, setNombreCohorte] = useState(
    () => new URLSearchParams(window.location.search).get('cohorte_nombre') ?? '',
  );
  const [seleccionadoId, setSeleccionadoId] = useState('');
  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const metricas = useMetricas(filtros, rangoInvalido);
  const resumen = useMemo(() => resumenDe(metricas.items), [metricas.items]);

  useEffect(() => {
    if (metricas.items.length === 0) {
      if (seleccionadoId) setSeleccionadoId('');
      return;
    }
    if (!metricas.items.some((fila) => fila.modelo.id === seleccionadoId)) {
      setSeleccionadoId(metricas.items[0]?.modelo.id ?? '');
    }
  }, [metricas.items, seleccionadoId]);

  const detalle =
    metricas.items.find((fila) => fila.modelo.id === seleccionadoId) ?? metricas.items[0] ?? null;

  function quitarCohorte() {
    setFiltros((actuales) => ({ ...actuales, cohorte_id: '' }));
    setNombreCohorte('');
    quitarCohorteDeUrl();
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Métricas de investigación"
        description="Predicciones, revisión médica y desempeño por modelo, con denominadores explícitos."
      />

      <MetricasNav />

      {filtros.cohorte_id ? (
        <Callout tone="info" title="Cohorte aplicada">
          <p className="font-medium text-foreground">{nombreCohorte || 'Cohorte seleccionada'}</p>
          <p>
            El agregado se limita a los casos de esta cohorte. Los filtros de fecha y modelo se
            aplican sobre ese conjunto.
          </p>
          <div className="mt-2">
            <Button variant="secondary" size="sm" onClick={quitarCohorte}>
              Quitar cohorte
            </Button>
          </div>
        </Callout>
      ) : null}

      <div id="metodologia" className="scroll-mt-20">
        <Callout tone="info" title="Alcance de las métricas">
          La referencia es la decisión médica registrada, no un estándar diagnóstico independiente.
          La cobertura y la aceptación se calculan sobre las inferencias del período; ROC y AUC solo
          se muestran cuando la API las publica.
        </Callout>
      </div>

      <FiltrosMetricas
        filtros={filtros}
        modelos={metricas.modelos}
        rangoInvalido={rangoInvalido}
        onCambio={setFiltros}
      />

      {rangoInvalido ? (
        <Callout tone="warning" role="alert">
          La fecha inicial no puede ser posterior a la final.
        </Callout>
      ) : null}

      {metricas.error ? (
        <Callout tone="danger" role="alert" title="No se pudieron cargar las métricas">
          {metricas.error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={metricas.recargar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {metricas.cargando ? <EsqueletoMetricas /> : null}

      {!metricas.cargando && !metricas.error && !rangoInvalido && metricas.items.length === 0 ? (
        <EmptyState
          as="h2"
          title="Sin métricas disponibles"
          description="No hay modelos ni inferencias para los filtros seleccionados."
        />
      ) : null}

      {!metricas.cargando && !metricas.error && !rangoInvalido && detalle ? (
        <div className="space-y-6">
          <div id="resumen" className="scroll-mt-20 space-y-2">
            <MetricStrip label="Resumen del período">
              <MetricCard
                label="Predicciones"
                value={formatearNumero(resumen.total)}
                detail="inferencias, todos los modelos"
              />
              <MetricCard
                label="Revisadas"
                value={formatearNumero(resumen.revisadas)}
                detail={denominador(resumen.revisadas, resumen.total)}
              />
              <MetricCard
                label="Cobertura"
                value={formatearPorcentaje(resumen.cobertura)}
                detail={`${formatearNumero(resumen.revisadas)} de ${formatearNumero(resumen.total)} inferencias`}
              />
              <MetricCard
                label="Aceptación"
                value={formatearPorcentaje(resumen.aceptacion)}
                detail={`${formatearNumero(resumen.acepta)} de ${formatearNumero(resumen.revisadas)} revisadas`}
              />
            </MetricStrip>
            <p className="text-xs text-muted-foreground">
              Unidad: inferencia · N = {formatearNumero(resumen.total)} · cobertura = revisadas / N
              · aceptación = acepta / revisadas · acuerdo = acepta / N.
            </p>
          </div>

          <div id="detalle" className="scroll-mt-20">
            <DetalleModelo
              metricas={detalle}
              modelos={metricas.modelos}
              onSeleccionar={setSeleccionadoId}
            />
          </div>

          <div id="comparativa" className="scroll-mt-20">
            <ComparativaModelos items={metricas.items} seleccionadoId={detalle.modelo.id} />
          </div>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Los resultados agregados se restringen a la institución del investigador y cada consulta se
        registra en la bitácora.
      </p>
    </section>
  );
}
