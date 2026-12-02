import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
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
  onCrearCaso: (paciente: Paciente) => void;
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
  onCrearCaso,
  onRegistrar,
  onLimpiarFiltros,
}: PacientesTablaProps) {
  const conFiltro = q !== '' || incluirArchivados;
  const [orden, setOrden] = useState<'paciente' | 'fecha'>('paciente');
  const [direccion, setDireccion] = useState<'asc' | 'desc'>('asc');
  const ordenados = [...pacientes].sort((uno, otro) => {
    const diferencia =
      orden === 'paciente'
        ? uno.codigo.localeCompare(otro.codigo, 'es')
        : new Date(uno.creado_en).getTime() - new Date(otro.creado_en).getTime();
    return direccion === 'asc' ? diferencia : -diferencia;
  });
  const alternar = (campo: 'paciente' | 'fecha') => {
    if (campo === orden) {
      setDireccion((valor) => (valor === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setOrden(campo);
    setDireccion('asc');
  };
  const ariaDe = (campo: 'paciente' | 'fecha') =>
    orden === campo ? (direccion === 'asc' ? 'ascending' : 'descending') : 'none';
  const flechaDe = (campo: 'paciente' | 'fecha') =>
    orden === campo ? (
      direccion === 'asc' ? (
        <ArrowUp aria-hidden className="size-3.5" />
      ) : (
        <ArrowDown aria-hidden className="size-3.5" />
      )
    ) : null;

  return (
    <Table caption="Pacientes registrados">
      <TableHeader>
        <TableRow>
          <TableHead aria-sort={ariaDe('paciente')}>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 gap-1"
              onClick={() => alternar('paciente')}
              aria-label="Ordenar por paciente"
            >
              Paciente
              {flechaDe('paciente')}
            </Button>
          </TableHead>
          <TableHead>Casos</TableHead>
          <TableHead aria-sort={ariaDe('fecha')}>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 gap-1"
              onClick={() => alternar('fecha')}
              aria-label="Ordenar por fecha de alta"
            >
              Fecha de alta
              {flechaDe('fecha')}
            </Button>
          </TableHead>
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
          ordenados.map((paciente) => (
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
