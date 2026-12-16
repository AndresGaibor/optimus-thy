import { Link } from 'react-router-dom';
import { Button, Select } from '../../../design-system';
import type { CasoResumen } from '../../../api/pacientes';
import { useSesionOpcional } from '../../../session/SessionContext';
import { fecha } from './compartidos';
import { useIdentidadVisible } from './useIdentidadVisible';

interface InferenciaContextoProps {
  pacienteId?: string | undefined;
  pacienteCodigo: string;
  casos: CasoResumen[];
  casoId: string;
  onCambiarCaso: (id: string) => void;
  cambiarBloqueado: boolean;
  contextoDisponible?: boolean;
  destinoCaso?: string | undefined;
}

/** Barra clínica compacta: paciente, caso, fecha, identidad bajo demanda y accesos del espacio. */
export function InferenciaContexto({
  pacienteId,
  pacienteCodigo,
  casos,
  casoId,
  onCambiarCaso,
  cambiarBloqueado,
  contextoDisponible = true,
  destinoCaso,
}: InferenciaContextoProps) {
  const sesion = useSesionOpcional();
  const claveSesion = sesion
    ? `${sesion.usuario?.id ?? '-'}:${sesion.rolActivo ?? '-'}:${sesion.permisos.join(',')}`
    : '';
  const permisos = sesion?.permisos ?? [];
  const puedeVerIdentidad = Boolean(
    pacienteId?.trim() && contextoDisponible && permisos.includes('paciente.leer'),
  );
  const { identidad, cargando, error, mostrar, ocultar } = useIdentidadVisible(
    pacienteId,
    puedeVerIdentidad,
    claveSesion,
  );
  const caso = casos.find((item) => item.id === casoId) ?? null;
  const codigoPaciente = pacienteCodigo?.trim() ? pacienteCodigo : 'Código no disponible';
  const codigoCaso = caso?.codigo?.trim() ? caso.codigo : null;
  const accionesBloqueadas = !contextoDisponible || codigoCaso === null;
  const variosCasos = casos.length > 1;
  const rutaCaso =
    destinoCaso ?? `/medico/casos/${encodeURIComponent(casoId)}${caso ? '' : '?tab=ecografias'}`;

  return (
    <section
      aria-label="Contexto clínico"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-card border border-border bg-surface px-3 py-1.5"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-base font-semibold text-foreground">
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
              variant="outline"
              size="sm"
              className="h-7"
              loading={cargando}
              onClick={() => {
                if (identidad) ocultar();
                else void mostrar();
              }}
            >
              {identidad ? 'Ocultar identidad' : 'Mostrar identidad'}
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
        {error ? (
          <p className="text-small text-danger" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {variosCasos ? (
        <div className="inferencia-contexto-selector flex items-center gap-2">
          <label
            htmlFor="inferencia-caso"
            className="shrink-0 text-caption font-medium text-muted-foreground"
          >
            Caso clínico
          </label>
          <Select
            id="inferencia-caso"
            aria-label="Caso clínico"
            className="min-w-0 flex-1"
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
            Volver al caso
          </Button>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link to={rutaCaso}>Volver al caso</Link>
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
  );
}
