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
import { formatearNumero } from '../formato';
import { etiquetaResultado } from './compartidos';

export interface MatrizDecisionesProps {
  metricas: MetricasModelo;
}

/** Cruce entre clase predicha y decisión médica registrada. */
export function MatrizDecisiones({ metricas }: MatrizDecisionesProps) {
  const { modelo } = metricas;
  const filas = metricas.por_resultado.filter((fila) => fila.total > 0);

  return (
    <section aria-labelledby={`matriz-${modelo.id}`} className="space-y-2">
      <h3 id={`matriz-${modelo.id}`} className="text-sm font-semibold text-foreground">
        Matriz de decisiones por resultado
      </h3>
      {filas.length > 0 ? (
        <>
          <div className="overflow-x-auto">
            <Table
              caption={`Matriz de decisiones del modelo ${modelo.nombre} ${versionMostrada(
                modelo.version,
              )}`}
            >
              <TableHeader>
                <TableRow>
                  <TableHead>Resultado</TableHead>
                  <TableHead className="text-right">Acepta</TableHead>
                  <TableHead className="text-right">Corrige</TableHead>
                  <TableHead className="text-right">Descarta</TableHead>
                  <TableHead className="text-right">Pendiente</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filas.map((fila) => (
                  <TableRow key={fila.resultado}>
                    <TableHead scope="row">{etiquetaResultado(fila.resultado)}</TableHead>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(fila.acepta)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(fila.corrige)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(fila.descarta)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(fila.pendiente)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatearNumero(fila.total)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">
            Cruza la clase predicha con la decisión médica registrada. No es una validación clínica
            independiente.
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          No hay resultados predichos con decisiones para mostrar la matriz.
        </p>
      )}
    </section>
  );
}
