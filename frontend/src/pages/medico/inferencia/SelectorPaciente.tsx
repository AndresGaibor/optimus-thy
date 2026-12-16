import { Link, useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import {
  Button,
  Callout,
  EmptyState,
  PageHeader,
  Pagination,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../design-system';
import { crearCaso } from '../../../api/casos';
import { obtenerPaciente, type CoincidenciaIdentidad } from '../../../api/pacientes';
import { fechaCorta } from '../../../lib/fecha';
import { BuscadorPacienteClinico } from '../BuscadorPacienteClinico';
import { useListadoPacientes } from '../useListadoPacientes';
import { DialogoVerificacionPaciente } from './DialogoVerificacionPaciente';

/** Entrada a Análisis de IA: cada análisis se asocia a un paciente y caso explícitos. */
export function SelectorPaciente() {
  const navigate = useNavigate();
  const listado = useListadoPacientes();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [porVerificar, setPorVerificar] = useState<CoincidenciaIdentidad | null>(null);
  const clavesRef = useRef(new Map<string, string>());

  const abrirAnalisis = async (pacienteId: string, cantidadCasos: number) => {
    if (ocupado) return;
    if (cantidadCasos > 1) {
      navigate(`/medico/pacientes/${pacienteId}/inferencia`);
      return;
    }
    const crear = cantidadCasos === 0;
    const clave = crear ? (clavesRef.current.get(pacienteId) ?? crypto.randomUUID()) : null;
    if (clave) clavesRef.current.set(pacienteId, clave);
    setOcupado(pacienteId);
    setError(null);
    try {
      if (clave) await crearCaso(pacienteId, clave);
      const resultado = await obtenerPaciente(pacienteId);
      if (!resultado.ok) throw new Error();
      const casoUnico = resultado.data.casos.length === 1 ? resultado.data.casos[0] : null;
      if (clave) clavesRef.current.delete(pacienteId);
      if (casoUnico) {
        navigate(
          `/medico/pacientes/${pacienteId}/inferencia?caso=${encodeURIComponent(casoUnico.id)}`,
        );
      } else {
        navigate(`/medico/pacientes/${pacienteId}/inferencia`);
      }
    } catch {
      setError(
        crear
          ? 'No se pudo crear o cargar el caso. Reintenta la operación.'
          : 'No se pudieron cargar los casos del paciente. Reintenta la operación.',
      );
    } finally {
      setOcupado(null);
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Análisis de IA"
        description="Elige un paciente para abrir sus casos y continuar con el análisis de IA."
        actions={
          <Button asChild variant="outline">
            <Link to="/medico/pacientes">Nuevo paciente</Link>
          </Button>
        }
      />
      {error ? (
        <Callout tone="danger" role="alert">
          {error}
        </Callout>
      ) : null}
      <h2 className="text-base font-semibold text-foreground">Selecciona un paciente</h2>
      <BuscadorPacienteClinico
        busquedaCodigo={listado.busqueda}
        onCambiarBusquedaCodigo={listado.setBusqueda}
        onLimpiarBusquedaCodigo={listado.limpiarBusqueda}
        incluirArchivados={listado.incluirArchivados}
        onCambiarIncluirArchivados={listado.cambiarIncluirArchivados}
        etiquetaAccion="Seleccionar"
        onAbrirPaciente={(paciente, opciones) => {
          if (opciones.homonimo) {
            setPorVerificar(paciente);
            return;
          }
          void abrirAnalisis(paciente.id, paciente.total_casos);
        }}
        footerListado={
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
            <EmptyState
              title={listado.q ? 'Sin resultados' : 'Todavía no hay pacientes'}
              description={
                listado.q
                  ? `No hay pacientes que coincidan con «${listado.q}».`
                  : 'Registra un paciente antes de iniciar un análisis.'
              }
              action={
                listado.q ? (
                  <Button variant="outline" onClick={listado.limpiarBusqueda}>
                    Limpiar búsqueda
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link to="/medico/pacientes">Nuevo paciente</Link>
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <Table caption="Pacientes disponibles para análisis">
            <TableHeader>
              <TableRow>
                <TableHead>Código de paciente</TableHead>
                <TableHead className="text-right">Casos</TableHead>
                <TableHead>Fecha de alta</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listado.pacientes.map((paciente) => (
                <TableRow key={paciente.id}>
                  <TableCell className="font-medium">{paciente.codigo}</TableCell>
                  <TableCell className="text-right tabular-nums">{paciente.total_casos}</TableCell>
                  <TableCell>{fechaCorta(paciente.creado_en) ?? paciente.creado_en}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={ocupado !== null}
                      onClick={() => void abrirAnalisis(paciente.id, paciente.total_casos)}
                    >
                      {ocupado === paciente.id
                        ? 'Cargando…'
                        : paciente.total_casos === 0
                          ? 'Crear caso'
                          : 'Abrir análisis'}
                      <span className="sr-only">
                        {paciente.total_casos === 0 ? ' para ' : ' de '}
                        {paciente.codigo}
                      </span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </BuscadorPacienteClinico>
      <DialogoVerificacionPaciente
        paciente={porVerificar}
        onCerrar={() => setPorVerificar(null)}
        onContinuar={(paciente) => {
          setPorVerificar(null);
          void abrirAnalisis(paciente.id, paciente.total_casos);
        }}
      />
    </section>
  );
}
