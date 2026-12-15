import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Button,
  Callout,
  Dialog,
  Label,
  Pagination,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import { BuscadorPacienteClinico } from '../BuscadorPacienteClinico';
import { useListadoPacientes } from '../useListadoPacientes';

interface BuscadorPacientesProps {
  onSeleccionar: (pacienteId: string, pacienteCodigo: string) => void;
}

/** Búsqueda paginada de pacientes; nunca descarga el padrón completo. */
function BuscadorPacientes({ onSeleccionar }: BuscadorPacientesProps) {
  const listado = useListadoPacientes();

  return (
    <BuscadorPacienteClinico
      busquedaCodigo={listado.busqueda}
      onCambiarBusquedaCodigo={listado.setBusqueda}
      onLimpiarBusquedaCodigo={listado.limpiarBusqueda}
      incluirArchivados={listado.incluirArchivados}
      onCambiarIncluirArchivados={listado.cambiarIncluirArchivados}
      etiquetaAccion="Seleccionar"
      onAbrirPaciente={(paciente) => onSeleccionar(paciente.id, paciente.codigo)}
      footerListado={
        !listado.cargando && listado.error === null && listado.total > 0 ? (
          <Pagination
            total={listado.total}
            limit={listado.limite}
            offset={listado.desplazamiento}
            onOffsetChange={listado.setDesplazamiento}
            itemLabel="paciente"
          />
        ) : undefined
      }
    >
      {listado.cargando ? (
        <div className="flex justify-center p-8">
          <Spinner size="lg" label="Cargando pacientes" />
        </div>
      ) : listado.error ? (
        <Callout tone="danger" title="No se pudieron cargar los pacientes" role="alert">
          <div className="flex flex-col gap-3">
            <span>{listado.error}</span>
            <Button variant="secondary" size="sm" onClick={listado.recargar}>
              Reintentar
            </Button>
          </div>
        </Callout>
      ) : listado.pacientes.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">
          {listado.q === ''
            ? 'No hay pacientes registrados.'
            : `No hay pacientes que coincidan con «${listado.q}».`}
        </p>
      ) : (
        <Table caption="Pacientes para filtrar resultados">
          <TableHeader>
            <TableRow>
              <TableHead>Código interno</TableHead>
              <TableHead>Casos</TableHead>
              <TableHead className="text-right">Acción</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listado.pacientes.map((paciente) => (
              <TableRow key={paciente.id} className="h-14">
                <TableCell className="font-medium">{paciente.codigo}</TableCell>
                <TableCell className="text-muted-foreground">
                  {paciente.total_casos === 0
                    ? 'Sin casos'
                    : paciente.total_casos === 1
                      ? '1 caso'
                      : `${paciente.total_casos} casos`}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onSeleccionar(paciente.id, paciente.codigo)}
                    aria-label={`Elegir paciente ${paciente.codigo}`}
                  >
                    Elegir
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </BuscadorPacienteClinico>
  );
}

interface SelectorPacienteFiltroProps {
  pacienteId: string;
  pacienteCodigo: string;
  onSeleccionar: (pacienteId: string, pacienteCodigo: string) => void;
  onQuitar: () => void;
}

/** Selector de paciente del filtro institucional con búsqueda paginada. */
export function SelectorPacienteFiltro({
  pacienteId,
  pacienteCodigo,
  onSeleccionar,
  onQuitar,
}: SelectorPacienteFiltroProps) {
  const [abierto, setAbierto] = useState(false);
  const [parametros, setParametros] = useSearchParams();

  const cambiarAbierto = (siguiente: boolean) => {
    setAbierto(siguiente);
    if (!siguiente && parametros.has('q')) {
      setParametros(
        (actuales) => {
          const limpios = new URLSearchParams(actuales);
          limpios.delete('q');
          return limpios;
        },
        { replace: true },
      );
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor="filtro-paciente">Paciente</Label>
      <div className="flex gap-1.5">
        <Button
          id="filtro-paciente"
          type="button"
          variant="outline"
          className="min-w-0 flex-1 justify-start overflow-hidden"
          aria-haspopup="dialog"
          onClick={() => setAbierto(true)}
        >
          <Search aria-hidden="true" />
          <span className="truncate">{pacienteCodigo || 'Todos los pacientes'}</span>
        </Button>
        {pacienteId ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Quitar filtro de paciente"
            onClick={onQuitar}
          >
            <X aria-hidden="true" />
          </Button>
        ) : null}
      </div>
      {abierto ? (
        <Dialog
          open
          onOpenChange={cambiarAbierto}
          title="Elegir paciente"
          description="Busca por nombre, documento o código; el resultado se filtra por UUID."
          size="lg"
        >
          <BuscadorPacientes
            onSeleccionar={(id, codigo) => {
              onSeleccionar(id, codigo);
              cambiarAbierto(false);
            }}
          />
        </Dialog>
      ) : null}
    </div>
  );
}

export type { SelectorPacienteFiltroProps };
