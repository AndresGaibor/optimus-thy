import { useEffect, useRef, useState } from 'react';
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

/** Catálogo maestro-detalle de conjuntos seudonimizados (HU-090). */
export function DatasetsPage() {
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const enfocarRef = useRef(false);
  const lista = useDatasets();
  const detalle = useDetalleDataset(seleccionado);

  useEffect(() => {
    if (!enfocarRef.current) return;
    enfocarRef.current = false;
    tituloRef.current?.focus();
  }, [seleccionado]);

  function seleccionar(id: string | null) {
    enfocarRef.current = true;
    setSeleccionado(id);
  }

  return (
    <section className="space-y-5">
      <PageHeader title="Datasets seudonimizados" />

      {!seleccionado ? (
        <Callout tone="info" title="Sujetos seudónimos, no anónimos">
          Se conserva un vínculo interno con el caso, no visible en esta consulta. Se publican
          rangos de edad, meses y un mínimo de k casos por clase; no son datos anónimos.
        </Callout>
      ) : null}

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
          description="Todavía no hay conjuntos seudonimizados. Aparecerán aquí cuando se construyan."
        />
      ) : null}

      {!lista.cargando && !lista.error && lista.items.length > 0 ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 ref={tituloRef} tabIndex={-1} className="text-lg font-semibold text-foreground">
              {seleccionado ? 'Exploración del dataset' : 'Catálogo'}
            </h2>
            {seleccionado ? (
              <Button variant="outline" size="sm" onClick={() => seleccionar(null)}>
                Volver al catálogo
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                {formatearNumero(lista.total)} {lista.total === 1 ? 'conjunto' : 'conjuntos'} · más
                reciente primero
              </p>
            )}
          </div>
          {seleccionado ? (
            <DetalleDataset
              key={seleccionado}
              dataset={detalle.dataset?.id === seleccionado ? detalle.dataset : null}
              cargando={detalle.cargando}
              error={detalle.error}
              onReintentar={detalle.recargar}
            />
          ) : (
            <ListaDatasets
              datasets={lista.items}
              seleccionado={seleccionado}
              onSeleccionar={seleccionar}
            />
          )}
        </div>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Las consultas y exportaciones se registran en la bitácora. Si un dataset deja de estar
        disponible, el servidor responde sin exponer datos de otra institución.
      </p>
    </section>
  );
}
