import { Button, TableCell, TableRow } from '../../design-system';
import { ActionsMenu } from '../../design-system/components/molecules/ActionsMenu';
import type { Paciente } from '../../api/pacientes';
import { formatearFecha } from './formato';

interface FilaPacienteProps {
  paciente: Paciente;
  onVerDetalle: (paciente: Paciente) => void;
  onArchivar: (paciente: Paciente) => void;
}

/** Fila del listado: código interno, casos, alta, estado y acciones conectadas. */
export function FilaPaciente({ paciente, onVerDetalle, onArchivar }: FilaPacienteProps) {
  const archivado = paciente.archivado_en != null;

  return (
    <TableRow>
      <TableCell className="text-sm font-medium">{paciente.codigo}</TableCell>
      <TableCell>{paciente.total_casos}</TableCell>
      <TableCell>{formatearFecha(paciente.creado_en)}</TableCell>
      <TableCell>
        <span className="inline-flex items-center gap-2 text-sm text-foreground">
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${archivado ? 'bg-muted-foreground' : 'bg-success'}`}
          />
          {archivado ? 'Archivado' : 'Activo'}
        </span>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-primary"
            onClick={() => onVerDetalle(paciente)}
          >
            Ver detalle
          </Button>
          <ActionsMenu
            label={`Acciones de ${paciente.codigo}`}
            items={[
              {
                label: archivado ? 'Desarchivar paciente' : 'Archivar paciente',
                onSelect: () => onArchivar(paciente),
              },
            ]}
          />
        </div>
      </TableCell>
    </TableRow>
  );
}
