import { UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../design-system';
import { obtenerIdentidadPaciente } from '../../api/pacientes';
import type { IdentidadPaciente, PacienteDetalle } from '../../api/pacientes';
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
}: DialogoDetallePacienteProps) {
  const [identidad, setIdentidad] = useState<IdentidadPaciente | null>(null);
  const [cargandoIdentidad, setCargandoIdentidad] = useState(false);
  const [errorIdentidad, setErrorIdentidad] = useState<string | null>(null);
  const solicitudIdentidad = useRef(0);

  useEffect(() => {
    solicitudIdentidad.current += 1;
    setIdentidad(null);
    setCargandoIdentidad(false);
    setErrorIdentidad(null);
  }, [abierto, paciente?.id]);

  const verificarIdentidad = useCallback(async () => {
    if (!paciente || cargandoIdentidad) return;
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
  }, [cargandoIdentidad, paciente]);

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
                <p className="text-2xl font-semibold text-foreground">{paciente.codigo}</p>
                <p className="text-sm text-muted-foreground">
                  {paciente.archivado_en != null ? 'Archivado' : 'Activo'}
                </p>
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
                  <div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void verificarIdentidad()}
                      disabled={cargandoIdentidad}
                    >
                      {cargandoIdentidad ? 'Verificando…' : 'Verificar identidad'}
                    </Button>
                  </div>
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
                <h3 className="text-base font-semibold text-foreground">Casos clínicos</h3>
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
