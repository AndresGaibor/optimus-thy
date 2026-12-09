import type { MetricasModelo } from '../../../api/metricas';
import { Badge } from '../../../design-system/components/atoms/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { versionMostrada } from '../../../lib/modelo';
import { formatearNumero, formatearPorcentaje } from '../formato';
import { estadoRoc, resumenDe } from './calculos';

export interface ComparativaModelosProps {
  items: MetricasModelo[];
  seleccionadoId: string;
}

/** Tabla final para comparar volumen, cobertura, revisión y ROC entre modelos. */
export function ComparativaModelos({ items, seleccionadoId }: ComparativaModelosProps) {
  return (
    <section aria-labelledby="comparativa-modelos" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="comparativa-modelos" className="text-lg font-semibold text-foreground">
          Comparación entre modelos
        </h2>
        <p className="text-xs text-muted-foreground">
          N = inferencias del período · misma unidad y filtros globales.
        </p>
      </div>
      <div className="overflow-x-auto">
        <Table caption="Comparación entre modelos">
          <TableHeader>
            <TableRow>
              <TableHead>Modelo</TableHead>
              <TableHead className="text-right">N</TableHead>
              <TableHead className="text-right">Revisadas</TableHead>
              <TableHead className="text-right">Cobertura</TableHead>
              <TableHead className="text-right">Acepta</TableHead>
              <TableHead className="text-right">Corrige</TableHead>
              <TableHead className="text-right">Descarta</TableHead>
              <TableHead className="text-right">Pendiente</TableHead>
              <TableHead className="text-right">Aceptación</TableHead>
              <TableHead className="text-right">Acuerdo</TableHead>
              <TableHead>ROC / AUC</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((metricas) => {
              const resumen = resumenDe([metricas]);
              const roc = estadoRoc(metricas);
              return (
                <TableRow
                  key={metricas.modelo.id}
                  className={
                    metricas.modelo.id === seleccionadoId ? 'bg-surface-subtle' : undefined
                  }
                >
                  <TableHead scope="row">
                    {metricas.modelo.nombre}
                    <span className="block text-xs font-normal text-muted-foreground">
                      Versión {versionMostrada(metricas.modelo.version)}
                    </span>
                  </TableHead>
                  <TableCell className="text-right tabular-nums">
                    {formatearNumero(metricas.total)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatearNumero(resumen.revisadas)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatearPorcentaje(resumen.cobertura)}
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
                    {formatearPorcentaje(resumen.aceptacion)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatearPorcentaje(resumen.acuerdo)}
                  </TableCell>
                  <TableCell>
                    <Badge tone={roc.tono}>{roc.texto}</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Cobertura = revisadas / N. Aceptación = acepta / revisadas. Acuerdo = acepta / N. Los casos
        pendientes se incluyen en N.
      </p>
    </section>
  );
}
