import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  Callout,
  DataPanel,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  Spinner,
  SupportNotice,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import { useListadoPacientes } from '../useListadoPacientes';

/** Entrada a la inferencia: elige explícitamente un paciente para abrir su caso. */
export function SelectorPaciente() {
  const navigate = useNavigate();
  const listado = useListadoPacientes();

  const seleccionar = (pacienteId: string) => {
    navigate(`/medico/pacientes/${pacienteId}/inferencia`);
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Inferencia de IA"
        description="Selecciona un paciente y un caso para analizar sus ecografías."
        actions={
          <Button asChild variant="outline">
            <Link to="/medico/pacientes">Ver pacientes</Link>
          </Button>
        }
      />
      <SupportNotice context="inferencia" compact />
      <DataPanel
        className="max-w-3xl"
        filters={
          <SearchInput
            value={listado.busqueda}
            onChange={(evento) => listado.setBusqueda(evento.target.value)}
            onClear={listado.limpiarBusqueda}
            placeholder="Buscar por código de paciente..."
            label="Buscar pacientes para inferencia"
            containerClassName="w-full"
          />
        }
        footer={
          listado.error === null && !listado.cargando && listado.total > 0 ? (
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
          <div className="flex items-center justify-center p-10">
            <Spinner size="lg" label="Cargando pacientes" />
          </div>
        ) : listado.error ? (
          <div className="p-4">
            <Callout tone="danger" title="No se pudieron cargar los pacientes" role="alert">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{listado.error}</span>
                <Button variant="secondary" size="sm" onClick={listado.recargar}>
                  Reintentar
                </Button>
              </div>
            </Callout>
          </div>
        ) : listado.pacientes.length === 0 ? (
          <div className="p-4">
            {listado.q === '' ? (
              <EmptyState
                title="Todavía no hay pacientes"
                description="Registra un paciente desde Pacientes para analizar sus ecografías."
                action={
                  <Button asChild variant="outline">
                    <Link to="/medico/pacientes">Ir a pacientes</Link>
                  </Button>
                }
              />
            ) : (
              <EmptyState
                title="Sin resultados"
                description={`No hay pacientes que coincidan con «${listado.q}».`}
                action={
                  <Button variant="outline" onClick={listado.limpiarBusqueda}>
                    Limpiar búsqueda
                  </Button>
                }
              />
            )}
          </div>
        ) : (
          <Table caption="Pacientes disponibles para inferencia">
            <TableHeader>
              <TableRow>
                <TableHead>Código interno</TableHead>
                <TableHead>Casos</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listado.pacientes.map((paciente) => (
                <TableRow key={paciente.id}>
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
                      onClick={() => seleccionar(paciente.id)}
                      disabled={paciente.total_casos === 0}
                      aria-label={
                        paciente.total_casos === 0
                          ? `Seleccionar ${paciente.codigo} (sin casos)`
                          : `Seleccionar ${paciente.codigo}`
                      }
                    >
                      Seleccionar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataPanel>
    </section>
  );
}
