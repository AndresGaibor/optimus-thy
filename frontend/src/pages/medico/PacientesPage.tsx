import { LockKeyhole, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Callout, PageHeader, Pagination, Toast } from '../../design-system';
import { obtenerPaciente, type Paciente, type PacienteDetalle } from '../../api/pacientes';
import { crearCaso, ErrorCreacionCaso } from '../../api/casos';
import { usePermisosSesion } from '../../session/SessionContext';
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
  const navigate = useNavigate();
  const puedeCrearCaso = usePermisosSesion().includes('paciente.escribir');
  const intentosCaso = useRef(
    new Map<
      string,
      { claveIdempotencia: string; idsIniciales: Set<string>; requiereReconciliar: boolean }
    >(),
  );
  const creandoCaso = useRef(false);
  const [avisoExito, setAvisoExito] = useState<string | null>(null);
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

  const crearCasoDe = useCallback(
    async (paciente: PacienteDetalle) => {
      if (!puedeCrearCaso || paciente.archivado_en != null || creandoCaso.current) {
        return;
      }

      let intento = intentosCaso.current.get(paciente.id);
      if (!intento) {
        intento = {
          claveIdempotencia: crypto.randomUUID(),
          idsIniciales: new Set(paciente.casos.map((caso) => caso.id)),
          requiereReconciliar: false,
        };
        intentosCaso.current.set(paciente.id, intento);
      }

      const abrirCasoCreado = (id: string) => {
        intentosCaso.current.delete(paciente.id);
        setPacienteCreado(null);
        navigate(`/medico/casos/${encodeURIComponent(id)}?tab=ficha`, {
          state: { casoCreado: true },
        });
        void Promise.resolve()
          .then(() => listado.recargar())
          .catch(() => undefined);
      };

      const reconciliar = async (): Promise<string | null> => {
        let resultado;
        try {
          resultado = await obtenerPaciente(paciente.id);
        } catch {
          intento!.requiereReconciliar = true;
          throw new Error(
            'No se pudo comprobar si el caso se creó. Reintenta para reconciliar antes de otra solicitud.',
          );
        }
        if (!resultado.ok) {
          intento!.requiereReconciliar = true;
          throw new Error(
            'No se pudo comprobar si el caso se creó. Reintenta para reconciliar antes de otra solicitud.',
          );
        }

        const nuevos = resultado.data.casos.filter((caso) => !intento!.idsIniciales.has(caso.id));
        if (nuevos.length === 1) return nuevos[0]!.id;
        if (nuevos.length > 1) {
          intento!.requiereReconciliar = true;
          throw new Error(
            'Se encontraron varios casos nuevos. Revisa el historial antes de volver a intentar.',
          );
        }
        intento!.requiereReconciliar = false;
        return null;
      };

      creandoCaso.current = true;
      try {
        if (intento.requiereReconciliar) {
          const casoExistente = await reconciliar();
          if (casoExistente) {
            abrirCasoCreado(casoExistente);
            return;
          }
        }

        try {
          const respuesta = await crearCaso(paciente.id, intento.claveIdempotencia);
          abrirCasoCreado(respuesta.id);
        } catch (error) {
          if (!(error instanceof ErrorCreacionCaso) || !error.incierto) {
            intentosCaso.current.delete(paciente.id);
            throw new Error('No se pudo crear el caso. Inténtalo de nuevo.');
          }
          intento.requiereReconciliar = true;
          const casoExistente = await reconciliar();
          if (casoExistente) {
            abrirCasoCreado(casoExistente);
            return;
          }
          throw new Error(
            'La solicitud no confirmó el caso. El historial se comprobó; puedes reintentar sin duplicarlo.',
          );
        }
      } finally {
        creandoCaso.current = false;
      }
    },
    [listado, navigate, puedeCrearCaso],
  );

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
            </div>
          </div>
        </Callout>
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
        puedeCrearCaso={puedeCrearCaso}
        onCrearCaso={crearCasoDe}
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
