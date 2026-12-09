import type { Dataset } from '../../../api/datasets';
import { Badge } from '../../../design-system/components/atoms/Badge';
import { Button } from '../../../design-system/components/atoms/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../design-system/components/atoms/Card';
import { Spinner } from '../../../design-system/components/atoms/Spinner';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { fechaHora } from '../../../lib/fecha';
import { formatearNumero } from '../formato';
import { BotonExportar } from './BotonExportar';
import { COLUMNAS_CASO, huellaCorta, metadatosDetalle, SIN_DATO, variablesDe } from './compartidos';
import { VistaPreviaFilas } from './VistaPreviaFilas';

export interface DetalleDatasetProps {
  dataset: Dataset | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
}

/** Detalle autorizado del dataset: metadatos, variables y vista previa seudonimizada. */
export function DetalleDataset({ dataset, cargando, error, onReintentar }: DetalleDatasetProps) {
  if (error) {
    return (
      <Callout tone="danger" role="alert" title="No se pudo abrir el dataset">
        {error}
        <div className="mt-3">
          <Button variant="secondary" size="sm" onClick={onReintentar}>
            Reintentar
          </Button>
        </div>
      </Callout>
    );
  }

  if (cargando || !dataset) {
    return (
      <div className="flex justify-center p-10">
        <Spinner size="lg" label="Cargando filas del dataset" />
      </div>
    );
  }

  const metadatos = metadatosDetalle(dataset);
  const variables = metadatos.variables ?? variablesDe(dataset.items);
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle as="h2" className="text-lg">
              {dataset.nombre}
            </CardTitle>
            <CardDescription>{dataset.descripcion ?? ''}</CardDescription>
          </div>
          <Badge tone={metadatos.estado.tono}>{metadatos.estado.texto}</Badge>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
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
            <dd className="tabular-nums">{fechaHora(dataset.creado_en) ?? SIN_DATO}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Registros</dt>
            <dd className="tabular-nums">{formatearNumero(dataset.total_casos)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">k mínimo / efectivo</dt>
            <dd className="tabular-nums">
              {formatearNumero(dataset.k)} / {formatearNumero(dataset.k_efectivo)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Huella abreviada</dt>
            <dd className="break-all font-mono text-xs">{huellaCorta(dataset.huella)}</dd>
          </div>
        </dl>
        <BotonExportar datasetId={dataset.id} nombre={dataset.nombre} />
      </CardHeader>
      <CardContent className="space-y-5">
        <Callout tone="info" title="Vista autorizada">
          Solo se publican sujetos seudónimos y campos clínicos desidentificados. El sistema
          conserva un vínculo interno con el caso, así que el conjunto es seudonimizado, no anónimo;
          esta vista no expone identificadores ni el vínculo. La exportación exige permiso y queda
          registrada en la bitácora.
        </Callout>

        <details // ui-excepcion: divulgación nativa de variables publicadas
          className="rounded-card border border-border p-3"
        >
          <summary // ui-excepcion: resumen nativo accesible
            className="cursor-pointer text-sm font-semibold text-foreground"
          >
            Variables publicadas
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {formatearNumero(variables.length)} de {formatearNumero(COLUMNAS_CASO.length)} campos
              con datos
            </span>
          </summary>
          <ul className="mt-2 flex flex-wrap gap-1">
            {variables.map((variable) => (
              <li key={variable}>
                <Badge tone="neutral">{variable}</Badge>
              </li>
            ))}
          </ul>
        </details>

        <VistaPreviaFilas dataset={dataset} />
      </CardContent>
    </Card>
  );
}
