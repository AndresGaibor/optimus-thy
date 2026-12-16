import { Plus, UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../design-system';
import { obtenerIdentidadPaciente } from '../../api/pacientes';
import type { IdentidadPaciente, PacienteDetalle } from '../../api/pacientes';
import { usePermisosSesion } from '../../session/SessionContext';
import { CasosDelPaciente } from './CasosDelPaciente';
import { formatearFecha } from './formato';

interface DialogoDetallePacienteProps {
  abierto: boolean;
  onAbiertoChange: (abierto: boolean) => void;
  cargando: boolean;
  error: string | null;
  paciente: PacienteDetalle | null;
  onReintentar: () => void;
  /** En homónimos exige verificar la identidad autorizada antes de abrir los casos. */
  requiereVerificacion?: boolean;
  puedeCrearCaso?: boolean;
  onCrearCaso?: (paciente: PacienteDetalle, nombreAutorizado?: string) => Promise<void>;
}

/** Inspector lateral de solo lectura con el detalle real del paciente y sus casos. */
export function DialogoDetallePaciente({
  abierto,
  onAbiertoChange,
  cargando,
  error,
  paciente,
  onReintentar,
  requiereVerificacion = false,
  puedeCrearCaso = false,
  onCrearCaso,
}: DialogoDetallePacienteProps) {
  const puedeVerIdentidad = usePermisosSesion().includes('paciente.leer');
  const [identidad, setIdentidad] = useState<IdentidadPaciente | null>(null);
  const [cargandoIdentidad, setCargandoIdentidad] = useState(false);
  const [errorIdentidad, setErrorIdentidad] = useState<string | null>(null);
  const [confirmandoCaso, setConfirmandoCaso] = useState(false);
  const [creandoCaso, setCreandoCaso] = useState(false);
  const [errorCreacionCaso, setErrorCreacionCaso] = useState<string | null>(null);
  const solicitudIdentidad = useRef(0);
  const solicitudCreacionCaso = useRef(false);

  useEffect(() => {
    solicitudIdentidad.current += 1;
    setIdentidad(null);
    setCargandoIdentidad(false);
    setErrorIdentidad(null);
    setConfirmandoCaso(false);
    setErrorCreacionCaso(null);
  }, [abierto, paciente?.id]);

  const confirmarCaso = async () => {
    if (
      !paciente ||
      !puedeCrearCaso ||
      paciente.archivado_en != null ||
      solicitudCreacionCaso.current ||
      !onCrearCaso
    ) {
      return;
    }
    solicitudCreacionCaso.current = true;
    setCreandoCaso(true);
    setErrorCreacionCaso(null);
    try {
      await onCrearCaso(
        paciente,
        identidad ? `${identidad.nombres} ${identidad.apellidos}` : undefined,
      );
      setConfirmandoCaso(false);
    } catch (error) {
      setErrorCreacionCaso(
        error instanceof Error ? error.message : 'No se pudo crear el caso. Inténtalo de nuevo.',
      );
    } finally {
      solicitudCreacionCaso.current = false;
      setCreandoCaso(false);
    }
  };

  const verificarIdentidad = useCallback(async () => {
    if (!puedeVerIdentidad || !paciente || cargandoIdentidad) return;
    const actual = ++solicitudIdentidad.current;
    setCargandoIdentidad(true);
    setErrorIdentidad(null);
    try {
      const respuesta = await obtenerIdentidadPaciente(paciente.id);
      if (actual !== solicitudIdentidad.current) return;
      if (!respuesta.ok) {
        setErrorIdentidad(
          respuesta.status === 403
            ? 'No tienes permiso para consultar la identidad de este paciente.'
            : 'No se pudo verificar la identidad. Reintenta.',
        );
        return;
      }
      setIdentidad(respuesta.data);
    } catch {
      if (actual !== solicitudIdentidad.current) return;
      setErrorIdentidad('No se pudo verificar la identidad. Reintenta.');
    } finally {
      if (actual === solicitudIdentidad.current) setCargandoIdentidad(false);
    }
  }, [cargandoIdentidad, paciente, puedeVerIdentidad]);

  return (
    <Dialog
      open={abierto}
      onOpenChange={onAbiertoChange}
      side="right"
      className="sm:max-w-lg"
      title="Detalle del paciente"
      description="Información del paciente y sus casos asociados."
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary">Cerrar</Button>
          </DialogClose>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {cargando ? (
          <div className="flex items-center justify-center py-6">
            <Spinner aria-label="Cargando detalle" />
          </div>
        ) : error ? (
          <div className="flex flex-col gap-3">
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
            <Button variant="secondary" onClick={onReintentar}>
              Reintentar
            </Button>
          </div>
        ) : paciente ? (
          <>
            <div className="flex items-center gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-card bg-selection text-selection-foreground">
                <UserRound aria-hidden="true" className="size-6" />
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-lg font-semibold text-foreground">
                  {identidad ? `${identidad.nombres} ${identidad.apellidos}` : paciente.codigo}
                </p>
                <p className="text-small text-muted-foreground">
                  {identidad ? `${paciente.codigo} · ` : ''}
                  {paciente.archivado_en != null ? 'Archivado' : 'Activo'}
                </p>
                {!identidad && puedeVerIdentidad ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="justify-start px-0"
                    onClick={() => void verificarIdentidad()}
                    disabled={cargandoIdentidad}
                  >
                    {cargandoIdentidad
                      ? 'Verificando…'
                      : requiereVerificacion
                        ? 'Verificar identidad'
                        : 'Ver identidad'}
                  </Button>
                ) : null}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <dt className="text-small text-muted-foreground">Fecha de alta</dt>
                <dd className="text-sm text-foreground">{formatearFecha(paciente.creado_en)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-small text-muted-foreground">Casos</dt>
                <dd className="text-sm text-foreground">{paciente.total_casos}</dd>
              </div>
            </dl>
            <section className="flex flex-col gap-3 border-t border-border-subtle pt-4">
              <h3 className="text-base font-semibold text-foreground">Identificación</h3>
              {requiereVerificacion && !identidad ? (
                <Callout tone="warning">
                  Selecciona el paciente correcto y verifica su identidad antes de abrir sus casos.
                </Callout>
              ) : null}
              {identidad ? (
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-muted-foreground">Nombres y apellidos</dt>
                    <dd className="text-sm text-foreground">
                      {identidad.nombres} {identidad.apellidos}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-muted-foreground">Documento</dt>
                    <dd className="text-sm text-foreground">{identidad.documento}</dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="text-small text-muted-foreground">Fecha de nacimiento</dt>
                    <dd className="text-sm text-foreground">
                      {formatearFecha(identidad.fecha_nacimiento)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="flex flex-col gap-2">
                  {errorIdentidad ? (
                    <Callout tone="danger" role="alert">
                      {errorIdentidad}
                    </Callout>
                  ) : null}
                </div>
              )}
            </section>
            {!requiereVerificacion || identidad ? (
              <section className="flex flex-col gap-3 border-t border-border-subtle pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-foreground">Casos clínicos</h3>
                  {puedeCrearCaso && paciente.archivado_en == null && onCrearCaso ? (
                    <Button
                      type="button"
                      onClick={() => {
                        setErrorCreacionCaso(null);
                        setConfirmandoCaso(true);
                      }}
                      disabled={creandoCaso}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      {paciente.casos.length === 0 ? 'Crear primer caso' : 'Nuevo caso'}
                    </Button>
                  ) : null}
                </div>
                {confirmandoCaso ? (
                  <Callout tone="warning" title="Confirma el paciente">
                    <div className="flex flex-col gap-3">
                      <p>
                        Se creará un caso para <strong>{paciente.codigo}</strong>
                        {identidad ? ` · ${identidad.nombres} ${identidad.apellidos}` : ''}.
                        Confirma que este es el paciente correcto.
                      </p>
                      {errorCreacionCaso ? (
                        <p className="text-sm text-danger" role="alert">
                          {errorCreacionCaso}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={() => void confirmarCaso()}
                          disabled={creandoCaso}
                          loading={creandoCaso}
                        >
                          Confirmar y crear caso
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setConfirmandoCaso(false)}
                          disabled={creandoCaso}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  </Callout>
                ) : null}
                <CasosDelPaciente
                  casos={paciente.casos}
                  puedeAnalizar={paciente.archivado_en == null}
                  onNavegar={() => onAbiertoChange(false)}
                />
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
