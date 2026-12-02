import {
  Button,
  Callout,
  EmptyState,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../design-system';
import type { Paciente } from '../../api/pacientes';
import { FilaPaciente } from './FilaPaciente';

export interface PacientesTablaProps {
  pacientes: Paciente[];
  cargando: boolean;
  error: string | null;
  q: string;
  incluirArchivados: boolean;
  onReintentar: () => void;
  onVerDetalle: (paciente: Paciente) => void;
  onArchivar: (paciente: Paciente) => void;
  onRegistrar: () => void;
  onLimpiarFiltros: () => void;
}

/** Tabla y estados del listado de pacientes. */
export function PacientesTabla({
  pacientes,
  cargando,
  error,
  q,
  incluirArchivados,
  onReintentar,
  onVerDetalle,
  onArchivar,
  onRegistrar,
  onLimpiarFiltros,
}: PacientesTablaProps) {
  const conFiltro = q !== '' || incluirArchivados;
  return (
    <Table caption="Pacientes registrados">
      <TableHeader>
        <TableRow>
          <TableHead>Paciente</TableHead>
          <TableHead>Casos</TableHead>
          <TableHead>Fecha de alta</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {error ? (
          <TableRow>
            <TableCell colSpan={5}>
              <Callout tone="danger" role="alert">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>{error}</span>
                  <Button variant="secondary" size="sm" onClick={onReintentar}>
                    Reintentar
                  </Button>
                </div>
              </Callout>
            </TableCell>
          </TableRow>
        ) : cargando ? (
          <TableRow>
            <TableCell colSpan={5}>
              <div className="flex items-center justify-center py-6">
                <Spinner aria-label="Cargando pacientes" />
              </div>
            </TableCell>
          </TableRow>
        ) : pacientes.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5}>
              <EmptyState
                as="h2"
                title={conFiltro ? 'No se encontraron pacientes' : 'Todavía no hay pacientes'}
                description={
                  conFiltro
                    ? 'Ajusta la búsqueda o incluye pacientes archivados.'
                    : 'Registra el primer paciente para empezar.'
                }
                action={
                  conFiltro ? (
                    <Button variant="secondary" onClick={onLimpiarFiltros}>
                      {q === '' ? 'Limpiar filtros' : 'Limpiar búsqueda'}
                    </Button>
                  ) : (
                    <Button onClick={onRegistrar}>Registrar paciente</Button>
                  )
                }
              />
            </TableCell>
          </TableRow>
        ) : (
          pacientes.map((paciente) => (
            <FilaPaciente
              key={paciente.id}
              paciente={paciente}
              onVerDetalle={onVerDetalle}
              onArchivar={onArchivar}
            />
          ))
        )}
      </TableBody>
    </Table>
  );
}
