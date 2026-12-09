import type { MetricasModelo } from '../../../api/metricas';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { versionMostrada } from '../../../lib/modelo';
import { porcentajeDe } from './calculos';
import { etiquetaResultado } from './compartidos';
import { formatearNumero } from '../formato';

interface TablaMetricasProps {
  metricas: MetricasModelo;
}

/** Conteos de la referencia registrada desglosados por clase predicha. */
export function TablaMetricas({ metricas }: TablaMetricasProps) {
  const { modelo } = metricas;
  const version = versionMostrada(modelo.version);

  return (
    <section aria-labelledby={`desglose-${modelo.id}`} className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`desglose-${modelo.id}`} className="text-sm font-semibold text-foreground">
          Desglose por resultado predicho
        </h3>
        <p className="text-xs text-muted-foreground">
          Denominador del acuerdo: {formatearNumero(metricas.total)} inferencias
        </p>
      </div>
      <div className="overflow-x-auto">
        <Table caption={`Desglose por resultado del modelo ${modelo.nombre} ${version}`}>
          <TableHeader>
            <TableRow>
              <TableHead>Resultado</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Acepta</TableHead>
              <TableHead className="text-right">Corrige</TableHead>
              <TableHead className="text-right">Descarta</TableHead>
              <TableHead className="text-right">Pendiente</TableHead>
              <TableHead className="text-right">Acuerdo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="bg-surface-subtle font-semibold">
              <TableHead scope="row">Total del modelo</TableHead>
              <TableCell className="text-right tabular-nums">
                {formatearNumero(metricas.total)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatearNumero(metricas.acepta)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatearNumero(metricas.corrige)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatearNumero(metricas.descarta)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatearNumero(metricas.pendiente)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {porcentajeDe(metricas.acepta, metricas.total)}
              </TableCell>
            </TableRow>
            {metricas.por_resultado.map((conteo) => (
              <TableRow key={conteo.resultado}>
                <TableHead scope="row">{etiquetaResultado(conteo.resultado)}</TableHead>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(conteo.total)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(conteo.acepta)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(conteo.corrige)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(conteo.descarta)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatearNumero(conteo.pendiente)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {porcentajeDe(conteo.acepta, conteo.total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        El acuerdo es acepta / total de la fila; los casos pendientes se incluyen en el denominador.
        No es una validación clínica independiente.
      </p>
    </section>
  );
}
