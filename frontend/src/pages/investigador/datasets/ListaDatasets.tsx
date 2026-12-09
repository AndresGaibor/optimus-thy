import type { DatasetResumen } from '../../../api/datasets';
import { Badge } from '../../../design-system/components/atoms/Badge';
import { Button } from '../../../design-system/components/atoms/Button';
import { fechaCorta } from '../../../lib/fecha';
import { formatearNumero } from '../formato';
import { huellaCorta, metadatosDe, SIN_DATO } from './compartidos';

export interface ListaDatasetsProps {
  datasets: DatasetResumen[];
  seleccionado: string | null;
  onSeleccionar: (id: string) => void;
}

/** Catálogo denso de conjuntos; el detalle autorizado se abre al elegir uno. */
export function ListaDatasets({ datasets, seleccionado, onSeleccionar }: ListaDatasetsProps) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <ul className="divide-y divide-border">
        {datasets.map((dataset) => {
          const abierto = dataset.id === seleccionado;
          const metadatos = metadatosDe(dataset);
          return (
            <li key={dataset.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">{dataset.nombre}</h2>
                <div className="flex flex-wrap gap-1">
                  {abierto ? <Badge tone="info">Seleccionado</Badge> : null}
                  <Badge tone={metadatos.estado.tono}>{metadatos.estado.texto}</Badge>
                </div>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {dataset.descripcion ?? 'Sin descripción.'}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-muted-foreground">Origen</dt>
                  <dd className="font-medium">{metadatos.origen}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Cohorte</dt>
                  <dd className="font-medium">{metadatos.cohorte}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Creado</dt>
                  <dd className="tabular-nums">{fechaCorta(dataset.creado_en) ?? SIN_DATO}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Registros</dt>
                  <dd className="tabular-nums">{formatearNumero(dataset.total_casos)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Variables</dt>
                  <dd>
                    {metadatos.variables
                      ? formatearNumero(metadatos.variables.length)
                      : 'En el detalle'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">k efectivo</dt>
                  <dd className="tabular-nums">{formatearNumero(dataset.k_efectivo)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">k mínimo</dt>
                  <dd className="tabular-nums">{formatearNumero(dataset.k)}</dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs text-muted-foreground">Huella abreviada</dt>
                  <dd className="font-mono text-xs">{huellaCorta(dataset.huella)}</dd>
                </div>
              </dl>
              <Button
                variant={abierto ? 'secondary' : 'outline'}
                size="sm"
                className="mt-3"
                aria-label={`Abrir ${dataset.nombre}`}
                aria-pressed={abierto}
                onClick={() => onSeleccionar(dataset.id)}
              >
                {abierto ? 'Dataset abierto' : 'Abrir dataset'}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
