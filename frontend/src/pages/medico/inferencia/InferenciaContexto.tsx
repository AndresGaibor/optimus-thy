import { Link } from 'react-router-dom';
import { Button, Select } from '../../../design-system';
import type { CasoResumen } from '../../../api/pacientes';
import { fecha } from './compartidos';

interface InferenciaContextoProps {
  pacienteCodigo: string;
  casos: CasoResumen[];
  casoId: string;
  onCambiarCaso: (id: string) => void;
  cambiarBloqueado: boolean;
}

/** Barra clínica compacta: paciente, caso, fecha y accesos del espacio. */
export function InferenciaContexto({
  pacienteCodigo,
  casos,
  casoId,
  onCambiarCaso,
  cambiarBloqueado,
}: InferenciaContextoProps) {
  const caso = casos.find((item) => item.id === casoId) ?? null;

  return (
    <section
      aria-label="Contexto clínico"
      className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-card border border-border bg-surface px-4 py-3"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
          Paciente
        </span>
        <span className="text-lg font-semibold text-foreground">{pacienteCodigo}</span>
      </div>

      <div className="flex min-w-48 flex-1 flex-col gap-0.5 sm:max-w-xs">
        <label
          htmlFor="inferencia-caso"
          className="text-caption font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Caso clínico
        </label>
        <Select
          id="inferencia-caso"
          value={casoId}
          disabled={cambiarBloqueado}
          onChange={(evento) => onCambiarCaso(evento.currentTarget.value)}
        >
          {casos.map((item) => (
            <option key={item.id} value={item.id}>
              {item.codigo}
            </option>
          ))}
        </Select>
      </div>

      {caso ? (
        <div className="flex flex-col gap-0.5">
          <span className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
            Fecha del caso
          </span>
          <span className="text-sm text-foreground">{fecha(caso.creado_en)}</span>
        </div>
      ) : null}

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to={`/medico/casos/${casoId}`}>Abrir caso</Link>
        </Button>
        <Button
          asChild
          variant="link"
          size="sm"
          className="h-8 px-0"
          aria-disabled={cambiarBloqueado}
        >
          <Link
            to="/medico/inferencia"
            onClick={(evento) => {
              if (cambiarBloqueado) evento.preventDefault();
            }}
          >
            Cambiar paciente
          </Link>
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
