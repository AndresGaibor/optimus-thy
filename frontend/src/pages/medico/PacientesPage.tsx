import { LockKeyhole, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, PageHeader, Pagination, Toast } from '../../design-system';
import { obtenerPaciente, type Paciente, type PacienteDetalle } from '../../api/pacientes';
import { crearCaso } from '../../api/casos';
import { BuscadorPacienteClinico } from './BuscadorPacienteClinico';
import { DialogoAltaPaciente } from './DialogoAltaPaciente';
import { DialogoArchivadoPaciente } from './DialogoArchivadoPaciente';
import { DialogoDetallePaciente } from './DialogoDetallePaciente';
import { PacientesTabla } from './PacientesTabla';
import { useAltaPaciente } from './useAltaPaciente';
import { useArchivadoPaciente } from './useArchivadoPaciente';
import { useListadoPacientes } from './useListadoPacientes';

export function PacientesPage() {
  const listado = useListadoPacientes();
  const [avisoExito, setAvisoExito] = useState<string | null>(null);
  const [errorCreacion, setErrorCreacion] = useState<string | null>(null);
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const [detalle, setDetalle] = useState<PacienteDetalle | null>(null);
  const [detalleCargando, setDetalleCargando] = useState(false);
  const [detalleError, setDetalleError] = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<Pick<Paciente, 'id' | 'codigo'> | null>(null);
  const [requiereVerificacion, setRequiereVerificacion] = useState(false);
  const [pacienteCreado, setPacienteCreado] = useState<Paciente | null>(null);
  const solicitudDetalle = useRef(0);

  const alCrear = useCallback(
    (paciente: Paciente) => {
      listado.alCrear(setAvisoExito, paciente);
      setPacienteCreado(paciente);
    },
    [listado],
  );
  const alta = useAltaPaciente(alCrear);
  const archivado = useArchivadoPaciente({
    cargarPacientes: listado.recargar,
    desplazamiento: listado.desplazamiento,
    incluirArchivados: listado.incluirArchivados,
    irAlInicio: () => listado.setDesplazamiento(0),
    avisar: setAvisoExito,
  });

  useEffect(() => {
    if (!avisoExito) return;
    const temporizador = setTimeout(() => setAvisoExito(null), 4000);
    return () => clearTimeout(temporizador);
  }, [avisoExito]);

  const verDetalle = useCallback(
    async (paciente: Pick<Paciente, 'id' | 'codigo'>, exigirVerificacion = false) => {
      const solicitud = ++solicitudDetalle.current;
      setSeleccionado(paciente);
      setRequiereVerificacion(exigirVerificacion);
      setDetalleAbierto(true);
      setDetalle(null);
      setDetalleCargando(true);
      setDetalleError(null);
      try {
        const resultado = await obtenerPaciente(paciente.id);
        if (solicitud !== solicitudDetalle.current) return;
        if (!resultado.ok) {
          setDetalleError('No se pudo cargar el detalle del paciente.');
          return;
        }
        setDetalle(resultado.data);
      } catch {
        if (solicitud === solicitudDetalle.current) {
          setDetalleError('No se pudo cargar el detalle del paciente.');
        }
      } finally {
        if (solicitud === solicitudDetalle.current) setDetalleCargando(false);
      }
    },
    [],
  );

  const cambiarDetalleAbierto = (abierto: boolean) => {
    if (!abierto) {
      solicitudDetalle.current += 1;
      setDetalle(null);
      setRequiereVerificacion(false);
    }
    setDetalleAbierto(abierto);
  };

  const reintentarDetalle = () => {
    if (seleccionado) void verDetalle(seleccionado, requiereVerificacion);
  };

  const crearCasoDe = async (paciente: Paciente) => {
    setErrorCreacion(null);
    try {
      await crearCaso(paciente.id);
      setPacienteCreado(null);
      setAvisoExito('Caso creado correctamente.');
      listado.recargar();
    } catch {
      setErrorCreacion('No se pudo crear el caso. Inténtalo de nuevo.');
    }
  };

  return (
    <section className="space-y-6">
      <PageHeader
        title="Pacientes"
        description="Consulta los pacientes registrados y accede a sus casos clínicos."
        actions={
          <Button onClick={alta.abrir}>
            <Plus aria-hidden="true" className="size-4" />
            Nuevo paciente
          </Button>
        }
      />

      {avisoExito && !pacienteCreado ? <Toast title={avisoExito} tone="success" /> : null}
      {pacienteCreado ? (
        <Callout tone="success" title="Paciente creado">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Código de paciente: <strong>{pacienteCreado.codigo}</strong>
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const creado = pacienteCreado;
                  setPacienteCreado(null);
                  void verDetalle(creado);
                }}
              >
                Abrir ficha
              </Button>
              <Button variant="outline" size="sm" onClick={() => void crearCasoDe(pacienteCreado)}>
                Crear caso
              </Button>
            </div>
          </div>
        </Callout>
      ) : null}
      {errorCreacion ? (
        <Toast title={errorCreacion} tone="danger" onDismiss={() => setErrorCreacion(null)} />
      ) : null}

      <BuscadorPacienteClinico
        busquedaCodigo={listado.busqueda}
        onCambiarBusquedaCodigo={listado.setBusqueda}
        onLimpiarBusquedaCodigo={listado.limpiarBusqueda}
        incluirArchivados={listado.incluirArchivados}
        onCambiarIncluirArchivados={listado.cambiarIncluirArchivados}
        etiquetaAccion="Abrir paciente"
        onAbrirPaciente={(paciente, opciones) => void verDetalle(paciente, opciones.homonimo)}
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
        <PacientesTabla
          pacientes={listado.pacientes}
          cargando={listado.cargando}
          error={listado.error}
          q={listado.q}
          incluirArchivados={listado.incluirArchivados}
          orden={listado.orden}
          direccion={listado.direccion}
          onOrdenar={listado.cambiarOrden}
          onReintentar={listado.recargar}
          onVerDetalle={(paciente) => void verDetalle(paciente)}
          onArchivar={archivado.abrir}
          onCrearCaso={(paciente) => void crearCasoDe(paciente)}
          onRegistrar={alta.abrir}
          onLimpiarFiltros={listado.limpiarFiltros}
        />
      </BuscadorPacienteClinico>
      <p className="flex items-center gap-2 text-small text-muted-foreground">
        <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
        El listado inicial usa códigos internos; la búsqueda por identidad exige permiso clínico y
        queda auditada.
      </p>
      <DialogoAltaPaciente
        abierto={alta.abierto}
        guardando={alta.guardando}
        formulario={alta.formulario}
        errores={alta.errores}
        error={alta.error}
        duplicado={alta.duplicado}
        onCambiar={alta.cambiar}
        onCerrar={() => alta.cambiarApertura(false)}
        onGuardar={() => void alta.guardar()}
        onConfirmarDuplicado={() => void alta.guardar(true)}
      />
      <DialogoDetallePaciente
        abierto={detalleAbierto}
        onAbiertoChange={cambiarDetalleAbierto}
        cargando={detalleCargando}
        error={detalleError}
        paciente={detalle}
        requiereVerificacion={requiereVerificacion}
        onReintentar={reintentarDetalle}
      />
      <DialogoArchivadoPaciente
        paciente={archivado.paciente}
        cargando={archivado.cargando}
        error={archivado.error}
        onConfirmar={() => void archivado.confirmar()}
        onCerrar={archivado.cerrar}
      />
    </section>
  );
}
