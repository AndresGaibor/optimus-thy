import { useState } from 'react';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { Callout } from '../../../design-system/components/molecules/Callout';
import { EmptyState } from '../../../design-system/components/molecules/EmptyState';
import { fechaHora } from '../../../lib/fecha';
import { formatearNumero } from '../formato';
import { BotonExportar } from './BotonExportar';
import {
  COLUMNAS_CASO,
  huellaCorta,
  metadatosDetalle,
  SIN_DATO,
  valorCaso,
  variablesDe,
} from './compartidos';

const FILAS_VISTA_PREVIA = 8;

export interface DetalleDatasetProps {
  id: string | null;
  dataset: Dataset | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
}

/** Detalle autorizado del dataset: metadatos, variables y vista previa anonimizada. */
export function DetalleDataset({
  id,
  dataset,
  cargando,
  error,
  onReintentar,
}: DetalleDatasetProps) {
  const [verTodas, setVerTodas] = useState(false);

  if (!id) {
    return (
      <EmptyState
        title="Elige un dataset"
        description="Selecciona un conjunto de la lista para consultar su ficha y sus filas anonimizadas."
      />
    );
  }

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
  const filas = verTodas ? dataset.items : dataset.items.slice(0, FILAS_VISTA_PREVIA);
  const hayMasFilas = dataset.items.length > FILAS_VISTA_PREVIA;

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle as="h2" className="text-lg">
              {dataset.nombre}
            </CardTitle>
            <CardDescription>{dataset.descripcion ?? 'Sin descripción.'}</CardDescription>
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
          Solo se publican sujetos seudónimos y campos clínicos anonimizados. Esta vista no incluye
          identificadores de pacientes ni vínculos con el caso original.
        </Callout>

        <section aria-labelledby="variables-dataset">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="variables-dataset" className="text-sm font-semibold text-foreground">
              Variables publicadas
            </h3>
            <p className="text-xs text-muted-foreground">
              {formatearNumero(variables.length)} de {formatearNumero(COLUMNAS_CASO.length)} campos
              con datos
            </p>
          </div>
          <ul className="mt-2 flex flex-wrap gap-1">
            {variables.map((variable) => (
              <li key={variable}>
                <Badge tone="neutral">{variable}</Badge>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="filas-dataset" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="filas-dataset" className="text-sm font-semibold text-foreground">
              Vista previa de filas
            </h3>
            <p className="text-xs text-muted-foreground">
              {formatearNumero(filas.length)} de {formatearNumero(dataset.items.length)} filas
            </p>
          </div>
          {dataset.items.length === 0 ? (
            <EmptyState
              title="Sin filas anonimizadas"
              description="El conjunto no publicó filas; revisa sus criterios de inclusión."
            />
          ) : (
            <>
              <Table caption="Filas anonimizadas del dataset">
                <TableHeader>
                  <TableRow>
                    {COLUMNAS_CASO.map((columna) => (
                      <TableHead key={columna.clave} className="whitespace-nowrap">
                        {columna.titulo}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filas.map((fila, indice) => (
                    <TableRow key={`${fila.sujeto}-${indice}`}>
                      {COLUMNAS_CASO.map((columna) => (
                        <TableCell key={columna.clave} className="whitespace-nowrap">
                          {valorCaso(fila, columna.clave)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {hayMasFilas ? (
                <Button variant="secondary" size="sm" onClick={() => setVerTodas(!verTodas)}>
                  {verTodas
                    ? 'Mostrar solo la vista previa'
                    : `Ver las ${formatearNumero(dataset.items.length)} filas`}
                </Button>
              ) : null}
            </>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
