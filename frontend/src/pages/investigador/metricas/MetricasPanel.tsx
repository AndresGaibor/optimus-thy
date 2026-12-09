import { useMemo } from 'react';
import type { MetricasModelo, ModeloMetricas } from '../../../api/metricas';
import { Skeleton } from '../../../design-system/components/atoms/Skeleton';
import { Spinner } from '../../../design-system/components/atoms/Spinner';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../../design-system/components/atoms/Tabs';
import { MetricCard, MetricStrip } from '../../../design-system/components/charts/MetricCards';
import { EmptyState } from '../../../design-system/components/molecules/EmptyState';
import { formatearNumero, formatearPorcentaje } from '../formato';
import { BarrasApiladas } from './BarrasApiladas';
import { ComparativaModelos } from './ComparativaModelos';
import { DetalleModelo } from './DetalleModelo';
import { MetodologiaMetricas } from './MetodologiaMetricas';
import { resumenDe } from './calculos';

// Dos columnas cuando cada panel dispone de al menos 32 rem.
const REJILLA_PANELES =
  'grid min-w-0 items-start gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,32rem),1fr))]'; // ui-excepcion: ancho mínimo de 32 rem por panel exigido por la especificación de P08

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

export interface MetricasPanelProps {
  items: MetricasModelo[];
  modelos: ModeloMetricas[];
  detalle: MetricasModelo | null;
  cargando: boolean;
  error: string | null;
  rangoInvalido: boolean;
  onSeleccionar: (id: string) => void;
}

/** Paneles de comparación, detalle y metodología. */
export function MetricasPanel({
  items,
  modelos,
  detalle,
  cargando,
  error,
  rangoInvalido,
  onSeleccionar,
}: MetricasPanelProps) {
  const resumen = useMemo(() => resumenDe(items), [items]);
  const hayDatos = !cargando && !error && !rangoInvalido && items.length > 0;
  const sinResultados = !cargando && !error && !rangoInvalido && items.length === 0;

  return (
    <>
      <Tabs defaultValue="comparacion">
        <TabsList aria-label="Vistas de métricas">
          <TabsTrigger value="comparacion">Comparación</TabsTrigger>
          <TabsTrigger value="detalle">Detalle del modelo</TabsTrigger>
          <TabsTrigger value="metodologia">Metodología</TabsTrigger>
        </TabsList>

        <TabsContent value="comparacion" className="space-y-4">
          {cargando ? <EsqueletoMetricas /> : null}

          {sinResultados ? (
            <EmptyState
              as="h2"
              title="Sin métricas disponibles"
              description="No hay modelos ni inferencias para los filtros seleccionados."
            />
          ) : null}

          {hayDatos ? (
            <>
              <div className="space-y-1">
                <MetricStrip label="Resumen del período">
                  <MetricCard
                    label="Predicciones"
                    value={formatearNumero(resumen.total)}
                    detail="Inferencias del filtro"
                  />
                  <MetricCard
                    label="Revisadas"
                    value={formatearNumero(resumen.revisadas)}
                    detail="Con decisión registrada"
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
              </div>

              <div className={REJILLA_PANELES}>
                <ComparativaModelos items={items} seleccionadoId={detalle?.modelo.id ?? ''} />
                <BarrasApiladas items={items} />
              </div>
            </>
          ) : null}
        </TabsContent>

        <TabsContent value="detalle" className="space-y-4">
          {cargando ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner size="sm" label="Cargando detalle del modelo" />
              Cargando detalle del modelo…
            </p>
          ) : null}

          {sinResultados ? (
            <EmptyState
              as="h2"
              title="Sin modelo en detalle"
              description="No hay un modelo para mostrar con los filtros seleccionados."
            />
          ) : null}

          {hayDatos && detalle ? (
            <DetalleModelo metricas={detalle} modelos={modelos} onSeleccionar={onSeleccionar} />
          ) : null}
        </TabsContent>

        <TabsContent value="metodologia">
          <MetodologiaMetricas />
        </TabsContent>
      </Tabs>

      <p className="text-xs text-muted-foreground">
        Los resultados agregados se restringen a la institución del investigador y cada consulta se
        registra en la bitácora.
      </p>
    </>
  );
}
