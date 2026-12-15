import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Select } from '../../../design-system';
import type { CasoResumen, IdentidadPaciente } from '../../../api/pacientes';
import { useSesionOpcional } from '../../../session/SessionContext';
import { DialogoVerificacionPaciente } from './DialogoVerificacionPaciente';
import { fecha } from './compartidos';

interface InferenciaContextoProps {
  pacienteId?: string | undefined;
  pacienteCodigo: string;
  casos: CasoResumen[];
  casoId: string;
  onCambiarCaso: (id: string) => void;
  cambiarBloqueado: boolean;
  contextoDisponible?: boolean;
}

/** Barra clínica compacta: paciente, caso, fecha y accesos del espacio. */
export function InferenciaContexto({
  pacienteId,
  pacienteCodigo,
  casos,
  casoId,
  onCambiarCaso,
  cambiarBloqueado,
  contextoDisponible = true,
}: InferenciaContextoProps) {
  const sesion = useSesionOpcional();
  const claveSesion = sesion
    ? `${sesion.usuario?.id ?? '-'}:${sesion.rolActivo ?? '-'}:${sesion.permisos.join(',')}`
    : '';
  const permisos = sesion?.permisos ?? [];
  const puedeVerIdentidad = Boolean(
    pacienteId?.trim() && contextoDisponible && permisos.includes('paciente.leer'),
  );
  const [identidad, setIdentidad] = useState<IdentidadPaciente | null>(null);
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const caso = casos.find((item) => item.id === casoId) ?? null;
  const codigoPaciente = pacienteCodigo?.trim() ? pacienteCodigo : 'Código no disponible';
  const codigoCaso = caso?.codigo?.trim() ? caso.codigo : null;
  const accionesBloqueadas = !contextoDisponible || codigoCaso === null;
  const variosCasos = casos.length > 1;

  useEffect(() => {
    setIdentidad(null);
    setDialogoAbierto(false);
  }, [pacienteId, pacienteCodigo, claveSesion]);

  useEffect(() => {
    if (!puedeVerIdentidad) {
      setIdentidad(null);
      setDialogoAbierto(false);
    }
  }, [puedeVerIdentidad]);

  const pacienteParaDialogo =
    dialogoAbierto && puedeVerIdentidad && pacienteId
      ? { id: pacienteId, codigo: codigoPaciente }
      : null;

  return (
    <>
      <section
        aria-label="Contexto clínico"
        className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-card border border-border bg-surface px-4 py-3"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-lg font-semibold text-foreground">
              Paciente {codigoPaciente} · Caso {codigoCaso ?? 'Código no disponible'}
              {identidad ? (
                <span className="font-normal text-muted-foreground">
                  {' '}
                  · {identidad.nombres} {identidad.apellidos}
                </span>
              ) : null}
            </p>
            {puedeVerIdentidad ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-7 px-0 underline underline-offset-2"
                onClick={() => setDialogoAbierto(true)}
              >
                Ver identidad
              </Button>
            ) : null}
          </div>
          {caso ? (
            <p className="text-small text-muted-foreground">
              Fecha del caso: {fecha(caso.creado_en)}
            </p>
          ) : codigoCaso === null ? (
            <p className="text-small text-muted-foreground">Código no disponible</p>
          ) : null}
        </div>

        {variosCasos ? (
          <div className="flex min-w-48 max-w-xs flex-1 flex-col gap-0.5">
            <label
              htmlFor="inferencia-caso"
              className="text-caption font-medium text-muted-foreground"
            >
              Caso clínico
            </label>
            <Select
              id="inferencia-caso"
              aria-label="Caso clínico"
              value={casoId}
              disabled={cambiarBloqueado}
              onChange={(evento) => onCambiarCaso(evento.currentTarget.value)}
            >
              {casos.map((item) => {
                const etiqueta = item.codigo
                  ? `${item.codigo} · ${fecha(item.creado_en)}`
                  : 'Código no disponible';
                return (
                  <option key={item.id} value={item.id} title={etiqueta}>
                    {etiqueta}
                  </option>
                );
              })}
            </Select>
          </div>
        ) : null}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {accionesBloqueadas ? (
            <Button variant="outline" size="sm" disabled>
              Abrir ficha
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link to={`/medico/casos/${casoId}`}>Abrir ficha</Link>
            </Button>
          )}
          <Button asChild variant="link" size="sm" className="h-8 px-0">
            <Link to="/medico/inferencia">Cambiar paciente</Link>
          </Button>
        </div>

        {cambiarBloqueado ? (
          <p className="basis-full text-small text-warning">
            Hay una operación en curso; el caso no cambia hasta que termine.
          </p>
        ) : null}
      </section>
      <DialogoVerificacionPaciente
        paciente={pacienteParaDialogo}
        modo="contexto"
        onCerrar={() => setDialogoAbierto(false)}
        onIdentidadVerificada={setIdentidad}
      />
    </>
  );
}
