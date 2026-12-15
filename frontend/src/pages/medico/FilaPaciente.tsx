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

/** Fila del listado con el código como acción principal y menú de acciones secundarias. */
export function FilaPaciente({
  paciente,
  onVerDetalle,
  onArchivar,
  onCrearCaso,
}: FilaPacienteProps) {
  const archivado = paciente.archivado_en != null;

  return (
    <TableRow>
      <TableCell className="font-medium">
        <Button
          variant="ghost"
          size="sm"
          className="h-auto max-w-full justify-start whitespace-normal p-0 text-left font-medium text-foreground"
          onClick={() => onVerDetalle(paciente)}
          aria-label={`Abrir ficha de ${paciente.codigo}`}
        >
          {paciente.codigo}
        </Button>
      </TableCell>
      <TableCell className="text-right tabular-nums">{paciente.total_casos}</TableCell>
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
          <ActionsMenu
            label={`Más acciones de ${paciente.codigo}`}
            items={[
              ...(paciente.total_casos > 0
                ? [{ label: 'Abrir casos', onSelect: () => onVerDetalle(paciente) }]
                : []),
              ...(!archivado
                ? [{ label: 'Crear caso', onSelect: () => onCrearCaso(paciente) }]
                : []),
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
