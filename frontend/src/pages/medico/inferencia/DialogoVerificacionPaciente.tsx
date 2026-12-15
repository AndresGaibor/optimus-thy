import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../../design-system';
import { obtenerIdentidadPaciente } from '../../../api/pacientes';
import type { CoincidenciaIdentidad, IdentidadPaciente } from '../../../api/pacientes';
import { formatearFecha } from '../formato';

interface DialogoVerificacionPacienteProps {
  paciente: CoincidenciaIdentidad | null;
  onCerrar: () => void;
  onContinuar: (paciente: CoincidenciaIdentidad) => void;
}

/** Para homónimos: verifica la identidad autorizada antes de una acción clínica. */
export function DialogoVerificacionPaciente({
  paciente,
  onCerrar,
  onContinuar,
}: DialogoVerificacionPacienteProps) {
  const [identidad, setIdentidad] = useState<IdentidadPaciente | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const solicitud = useRef(0);

  useEffect(() => {
    solicitud.current += 1;
    setIdentidad(null);
    setCargando(false);
    setError(null);
    return () => {
      solicitud.current += 1;
    };
  }, [paciente?.id]);

  const verificar = useCallback(async () => {
    if (!paciente || cargando) return;
    const actual = ++solicitud.current;
    setCargando(true);
    setError(null);
    try {
      const respuesta = await obtenerIdentidadPaciente(paciente.id);
      if (actual !== solicitud.current) return;
      if (!respuesta.ok) {
        setError(
          respuesta.status === 403
            ? 'No tienes permiso para consultar la identidad de este paciente.'
            : 'No se pudo verificar la identidad. Reintenta.',
        );
        return;
      }
      setIdentidad(respuesta.data);
    } catch {
      if (actual !== solicitud.current) return;
      setError('No se pudo verificar la identidad. Reintenta.');
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [cargando, paciente]);

  return (
    <Dialog
      open={paciente !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      title="Verifica la identidad del paciente"
      description="Confirma que abres el caso del paciente correcto antes de continuar."
      size="default"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button variant="secondary" onClick={onCerrar}>
              Cancelar
            </Button>
          </DialogClose>
          {identidad ? (
            <Button
              onClick={() => {
                if (paciente) onContinuar(paciente);
              }}
            >
              Continuar al análisis
            </Button>
          ) : (
            <Button onClick={() => void verificar()} disabled={cargando}>
              {cargando ? 'Verificando…' : 'Verificar identidad'}
            </Button>
          )}
        </div>
      }
    >
      {paciente ? (
        <div className="flex flex-col gap-4">
          <Callout tone="warning">Selecciona el paciente correcto</Callout>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Nombre y apellidos</dt>
              <dd className="text-sm text-foreground">
                {paciente.nombres} {paciente.apellidos}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Código</dt>
              <dd className="text-sm text-foreground">{paciente.codigo}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Documento enmascarado</dt>
              <dd className="text-sm text-foreground">{paciente.documento_enmascarado}</dd>
            </div>
          </dl>
          {cargando ? (
            <div className="flex items-center justify-center p-4">
              <Spinner label="Verificando identidad" />
            </div>
          ) : null}
          {error ? (
            <Callout tone="danger" role="alert">
              {error}
            </Callout>
          ) : null}
          {identidad ? (
            <dl className="grid grid-cols-1 gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2">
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
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
