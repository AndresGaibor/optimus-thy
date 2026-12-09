import type { ErrorPrediccion } from '../../../api/errores';
import { Badge } from '../../../design-system/components/atoms/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { fechaHora } from '../../../lib/fecha';
import { versionMostrada } from '../../../lib/modelo';
import { etiquetaResultado } from '../predicciones/compartidos';

const ETIQUETA_TIPO: Record<ErrorPrediccion['tipo'], string> = {
  falso_positivo: 'Falso positivo',
  falso_negativo: 'Falso negativo',
};

const SIN_DATO = '—';

export interface TablaErroresProps {
  items: ErrorPrediccion[];
}

/** Casos corregidos de la página actual, con la predicción y la corrección. */
export function TablaErrores({ items }: TablaErroresProps) {
  return (
    <div className="overflow-x-auto">
      <Table caption="Predicciones corregidas por el médico">
        <TableHeader>
          <TableRow>
            <TableHead>Discrepancia</TableHead>
            <TableHead>Caso</TableHead>
            <TableHead>Paciente</TableHead>
            <TableHead>Modelo</TableHead>
            <TableHead>Predicción de la IA</TableHead>
            <TableHead>Referencia médica</TableHead>
            <TableHead>Puntuación</TableHead>
            <TableHead>Fecha</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <Badge tone={item.tipo === 'falso_positivo' ? 'warning' : 'danger'}>
                  {ETIQUETA_TIPO[item.tipo]}
                </Badge>
              </TableCell>
              <TableCell className="text-xs">{item.caso_codigo}</TableCell>
              <TableCell className="text-xs">{item.paciente_codigo}</TableCell>
              <TableCell>
                {item.modelo.nombre} {versionMostrada(item.modelo.version)}
              </TableCell>
              <TableCell>{etiquetaResultado(item.resultado).texto}</TableCell>
              <TableCell>{etiquetaResultado(item.resultado_corregido).texto}</TableCell>
              <TableCell className="tabular-nums">
                {item.confianza == null ? SIN_DATO : item.confianza.toFixed(2)}
              </TableCell>
              <TableCell className="tabular-nums">
                {fechaHora(item.creado_en) ?? SIN_DATO}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
