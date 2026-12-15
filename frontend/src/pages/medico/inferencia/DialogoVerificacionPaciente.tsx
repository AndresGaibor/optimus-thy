import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Callout, Dialog, DialogClose, Spinner } from '../../../design-system';
import { obtenerIdentidadPaciente } from '../../../api/pacientes';
import type { CoincidenciaIdentidad, IdentidadPaciente } from '../../../api/pacientes';
import { formatearFecha } from '../formato';

export interface PacienteContextoIdentidad {
  id: string;
  codigo: string;
}

interface DialogoVerificacionPacienteProps {
  paciente: CoincidenciaIdentidad | PacienteContextoIdentidad | null;
  onCerrar: () => void;
  onContinuar?: (paciente: CoincidenciaIdentidad) => void;
  modo?: 'verificacion' | 'contexto';
  onIdentidadVerificada?: (identidad: IdentidadPaciente) => void;
}

function esCoincidencia(
  paciente: CoincidenciaIdentidad | PacienteContextoIdentidad,
): paciente is CoincidenciaIdentidad {
  return 'nombres' in paciente && 'apellidos' in paciente;
}

/** Verifica la identidad autorizada para homónimos o para consulta explícita en contexto. */
export function DialogoVerificacionPaciente({
  paciente,
  onCerrar,
  onContinuar,
  modo = 'verificacion',
  onIdentidadVerificada,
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
      onIdentidadVerificada?.(respuesta.data);
    } catch {
      if (actual !== solicitud.current) return;
      setError('No se pudo verificar la identidad. Reintenta.');
    } finally {
      if (actual === solicitud.current) setCargando(false);
    }
  }, [cargando, paciente, onIdentidadVerificada]);

  const esContexto = modo === 'contexto';

  return (
    <Dialog
      open={paciente !== null}
      onOpenChange={(abierto) => {
        if (!abierto) onCerrar();
      }}
      title={esContexto ? 'Identidad del paciente' : 'Verifica la identidad del paciente'}
      description={
        esContexto
          ? 'Consulta autorizada de la identidad del paciente de este caso.'
          : 'Confirma que abres el caso del paciente correcto antes de continuar.'
      }
      size="default"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {esContexto ? (
            <>
              <DialogClose asChild>
                <Button variant="secondary" onClick={onCerrar}>
                  {identidad ? 'Cerrar' : 'Cancelar'}
                </Button>
              </DialogClose>
              {identidad ? null : (
                <Button onClick={() => void verificar()} disabled={cargando}>
                  {cargando ? 'Verificando…' : 'Verificar identidad'}
                </Button>
              )}
            </>
          ) : (
            <>
              <DialogClose asChild>
                <Button variant="secondary" onClick={onCerrar}>
                  Cancelar
                </Button>
              </DialogClose>
              {identidad ? (
                <Button
                  onClick={() => {
                    if (paciente && onContinuar && esCoincidencia(paciente)) {
                      onContinuar(paciente);
                    }
                  }}
                >
                  Continuar al análisis
                </Button>
              ) : (
                <Button onClick={() => void verificar()} disabled={cargando}>
                  {cargando ? 'Verificando…' : 'Verificar identidad'}
                </Button>
              )}
            </>
          )}
        </div>
      }
    >
      {paciente ? (
        <div className="flex flex-col gap-4">
          {!esContexto ? <Callout tone="warning">Selecciona el paciente correcto</Callout> : null}
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {esCoincidencia(paciente) ? (
              <>
                <div className="flex flex-col gap-1">
                  <dt className="text-small text-muted-foreground">Nombre y apellidos</dt>
                  <dd className="text-sm text-foreground">
                    {paciente.nombres} {paciente.apellidos}
                  </dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-small text-muted-foreground">Documento enmascarado</dt>
                  <dd className="text-sm text-foreground">{paciente.documento_enmascarado}</dd>
                </div>
              </>
            ) : null}
            <div className="flex flex-col gap-1">
              <dt className="text-small text-muted-foreground">Código</dt>
              <dd className="text-sm text-foreground">{paciente.codigo}</dd>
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
