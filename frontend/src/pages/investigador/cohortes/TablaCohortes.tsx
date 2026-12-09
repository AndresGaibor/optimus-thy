import { Link } from 'react-router-dom';
import type { CohorteInvestigacion } from '../../../api/cohortes';
import { Badge } from '../../../design-system/components/atoms/Badge';
import { Button } from '../../../design-system/components/atoms/Button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system/components/atoms/Table';
import { fechaCorta } from '../../../lib/fecha';
import { casosDe, criteriosDe } from './compartidos';
import { SIN_DATO } from '../formato';

export interface TablaCohortesProps {
  cohortes: CohorteInvestigacion[];
  onBorrar: (cohorte: CohorteInvestigacion) => void;
}

function enlaceMetricas(cohorte: CohorteInvestigacion): string {
  return `/investigador/metricas?cohorte_id=${encodeURIComponent(
    cohorte.id,
  )}&cohorte_nombre=${encodeURIComponent(cohorte.nombre)}`;
}

/** Listado de cohortes con sus criterios, tamaño y acceso directo a métricas. */
export function TablaCohortes({ cohortes, onBorrar }: TablaCohortesProps) {
  return (
    <Table caption="Cohortes de investigación guardadas">
      <TableHeader>
        <TableRow>
          <TableHead>Cohorte y criterios</TableHead>
          <TableHead className="text-right">Casos</TableHead>
          <TableHead>Creada</TableHead>
          <TableHead>Actualizada</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {cohortes.map((cohorte) => {
          const criterios = criteriosDe(cohorte.filtros);
          return (
            <TableRow key={cohorte.id}>
              <TableCell className="min-w-56">
                <p className="font-medium text-foreground">{cohorte.nombre}</p>
                <ul className="mt-2 flex flex-wrap gap-1" aria-label="Criterios de la cohorte">
                  {criterios.slice(0, 4).map((criterio) => (
                    <li key={criterio}>
                      <Badge tone="neutral">{criterio}</Badge>
                    </li>
                  ))}
                  {criterios.length > 4 ? (
                    <li>
                      <Badge tone="neutral">+{criterios.length - 4} más</Badge>
                    </li>
                  ) : null}
                </ul>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {casosDe(cohorte.total_casos)}
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {fechaCorta(cohorte.creado_en) ?? SIN_DATO}
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">
                {fechaCorta(cohorte.actualizado_en) ?? SIN_DATO}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button asChild variant="secondary" size="sm">
                    <Link
                      to={enlaceMetricas(cohorte)}
                      aria-label={`Ver métricas de ${cohorte.nombre}`}
                    >
                      Ver métricas
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Borrar cohorte ${cohorte.nombre}`}
                    onClick={() => onBorrar(cohorte)}
                  >
                    Borrar
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
