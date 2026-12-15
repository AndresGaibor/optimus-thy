import { ArrowDown, ArrowUp } from 'lucide-react';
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
import type { DireccionPacientes, OrdenPacientes } from './useListadoPacientes';
import { FilaPaciente } from './FilaPaciente';

export interface PacientesTablaProps {
  pacientes: Paciente[];
  cargando: boolean;
  error: string | null;
  q: string;
  incluirArchivados: boolean;
  orden: OrdenPacientes;
  direccion: DireccionPacientes;
  onOrdenar: (orden: OrdenPacientes) => void;
  onReintentar: () => void;
  onVerDetalle: (paciente: Paciente) => void;
  onArchivar: (paciente: Paciente) => void;
  onCrearCaso: (paciente: Paciente) => void;
  onRegistrar: () => void;
  onLimpiarFiltros: () => void;
}

/** Tabla y estados del listado de pacientes; el orden pertenece al servidor. */
export function PacientesTabla({
  pacientes,
  cargando,
  error,
  q,
  incluirArchivados,
  orden,
  direccion,
  onOrdenar,
  onReintentar,
  onVerDetalle,
  onArchivar,
  onCrearCaso,
  onRegistrar,
  onLimpiarFiltros,
}: PacientesTablaProps) {
  const conFiltro = q !== '' || incluirArchivados;
  const cabeceraOrdenable = (campo: OrdenPacientes, titulo: string) => {
    const activo = orden === campo;
    const flecha = activo ? (
      direccion === 'asc' ? (
        <ArrowUp aria-hidden className="size-3.5" />
      ) : (
        <ArrowDown aria-hidden className="size-3.5" />
      )
    ) : null;
    return (
      <TableHead
        aria-sort={activo ? (direccion === 'asc' ? 'ascending' : 'descending') : undefined}
      >
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 h-auto gap-1 px-2 py-1 text-xs font-medium text-foreground"
          onClick={() => onOrdenar(campo)}
          aria-label={`Ordenar por ${titulo.toLocaleLowerCase('es')}`}
        >
          {titulo}
          {flecha}
        </Button>
      </TableHead>
    );
  };

  return (
    <Table caption="Pacientes registrados">
      <TableHeader>
        <TableRow>
          {cabeceraOrdenable('codigo', 'Código de paciente')}
          <TableHead className="text-right">Casos</TableHead>
          {cabeceraOrdenable('creado_en', 'Fecha de alta')}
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
              onCrearCaso={onCrearCaso}
            />
          ))
        )}
      </TableBody>
    </Table>
  );
}
