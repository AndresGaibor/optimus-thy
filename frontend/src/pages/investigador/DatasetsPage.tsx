import { useState } from 'react';
import { Button } from '../../design-system/components/atoms/Button';
import { Spinner } from '../../design-system/components/atoms/Spinner';
import { Callout } from '../../design-system/components/molecules/Callout';
import { EmptyState } from '../../design-system/components/molecules/EmptyState';
import { PageHeader } from '../../design-system/components/molecules/PageHeader';
import { DetalleDataset } from './datasets/DetalleDataset';
import { ListaDatasets } from './datasets/ListaDatasets';
import { useDatasets } from './datasets/useDatasets';
import { useDetalleDataset } from './datasets/useDetalleDataset';
import { formatearNumero } from './formato';

/** Catálogo maestro-detalle de conjuntos anonimizados (HU-090). */
export function DatasetsPage() {
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const lista = useDatasets();
  const detalle = useDetalleDataset(seleccionado);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Datasets anonimizados"
        description="Catálogo de conjuntos sin identificadores de paciente, listos para análisis agregado."
      />

      <Callout tone="info" title="Datos desidentificados">
        Cada fila usa un sujeto seudónimo, rangos de edad y meses en lugar de fechas exactas. Los
        conjuntos se publican con un mínimo de k casos por clase y no incluyen vínculos con el caso
        original.
      </Callout>

      {lista.error ? (
        <Callout tone="danger" role="alert" title="No se pudieron cargar los datasets">
          {lista.error}
          <div className="mt-3">
            <Button variant="secondary" size="sm" onClick={lista.recargar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : null}

      {lista.cargando ? (
        <div className="flex justify-center p-10">
          <Spinner size="lg" label="Cargando datasets" />
        </div>
      ) : null}

      {!lista.cargando && !lista.error && lista.items.length === 0 ? (
        <EmptyState
          as="h2"
          title="Sin datasets"
          description="Todavía no hay conjuntos anonimizados. Aparecerán aquí cuando se construyan."
        />
      ) : null}

      {!lista.cargando && !lista.error && lista.items.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-foreground">Catálogo</h2>
            <p className="text-sm text-muted-foreground">
              {formatearNumero(lista.total)} {lista.total === 1 ? 'conjunto' : 'conjuntos'} · más
              reciente primero
            </p>
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <ListaDatasets
                datasets={lista.items}
                seleccionado={seleccionado}
                onSeleccionar={setSeleccionado}
              />
            </div>
            <div className="lg:col-span-3">
              <DetalleDataset
                key={seleccionado ?? 'sin-seleccion'}
                id={seleccionado}
                dataset={detalle.dataset}
                cargando={detalle.cargando}
                error={detalle.error}
                onReintentar={detalle.recargar}
              />
            </div>
          </div>
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Las consultas se registran en la bitácora. Si un dataset deja de estar disponible, el
        servidor responde sin exponer datos de otra institución.
      </p>
    </section>
  );
}
