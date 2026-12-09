import type { DatasetResumen } from '../../../api/datasets';
import { Badge } from '../../../design-system/components/atoms/Badge';
import { Button } from '../../../design-system/components/atoms/Button';
import { formatearNumero } from '../formato';
import { metadatosDe } from './compartidos';

export interface ListaDatasetsProps {
  datasets: DatasetResumen[];
  seleccionado: string | null;
  onSeleccionar: (id: string) => void;
}

/** Catálogo compacto de conjuntos; el detalle autorizado se abre al elegir uno. */
export function ListaDatasets({ datasets, seleccionado, onSeleccionar }: ListaDatasetsProps) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <ul className="divide-y divide-border">
        {datasets.map((dataset) => {
          const abierto = dataset.id === seleccionado;
          const metadatos = metadatosDe(dataset);
          return (
            <li
              key={dataset.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5"
            >
              <div className="min-w-0 flex flex-col grow basis-56 shrink">
                <h2 className="text-sm font-semibold text-foreground">{dataset.nombre}</h2>
                <dl className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <div className="flex gap-1">
                    <dt>Cohorte</dt>
                    <dd className="text-foreground">{metadatos.cohorte}</dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>Origen</dt>
                    <dd className="text-foreground">{metadatos.origen}</dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>Registros</dt>
                    <dd className="tabular-nums text-foreground">
                      {formatearNumero(dataset.total_casos)}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={metadatos.estado.tono}>{metadatos.estado.texto}</Badge>
                <Button
                  variant={abierto ? 'secondary' : 'outline'}
                  size="sm"
                  aria-label={`Abrir ${dataset.nombre}`}
                  aria-pressed={abierto}
                  onClick={() => onSeleccionar(dataset.id)}
                >
                  {abierto ? 'Dataset abierto' : 'Abrir'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
