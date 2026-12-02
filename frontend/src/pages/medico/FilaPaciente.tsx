import { Button, TableCell, TableRow } from '../../design-system';
import { ActionsMenu } from '../../design-system/components/molecules/ActionsMenu';
import type { Paciente } from '../../api/pacientes';
import { fechaCorta } from '../../lib/fecha';

interface FilaPacienteProps {
  paciente: Paciente;
  onVerDetalle: (paciente: Paciente) => void;
  onArchivar: (paciente: Paciente) => void;
  onCrearCaso: (paciente: Paciente) => void;
}

/** Fila del listado: código interno, casos, alta, estado y acciones conectadas. */
export function FilaPaciente({
  paciente,
  onVerDetalle,
  onArchivar,
  onCrearCaso,
}: FilaPacienteProps) {
  const archivado = paciente.archivado_en != null;

  return (
    <TableRow>
      <TableCell className="text-sm font-medium">{paciente.codigo}</TableCell>
      <TableCell>{paciente.total_casos}</TableCell>
      <TableCell>{fechaCorta(paciente.creado_en) ?? paciente.creado_en}</TableCell>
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
        <div className="flex flex-wrap items-center justify-end gap-2">
          {paciente.total_casos === 0 && !archivado ? (
            <Button variant="secondary" size="sm" onClick={() => onCrearCaso(paciente)}>
              Crear caso
            </Button>
          ) : null}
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
