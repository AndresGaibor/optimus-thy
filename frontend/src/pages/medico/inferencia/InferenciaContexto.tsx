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
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-lg font-semibold text-foreground">
          Paciente {pacienteCodigo} · Caso {caso?.codigo ?? casoId}
        </p>
        {caso ? (
          <p className="text-small text-muted-foreground">
            Fecha del caso: {fecha(caso.creado_en)}
          </p>
        ) : null}
      </div>

      {casos.length > 1 ? (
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
            {casos.map((item) => (
              <option key={item.id} value={item.id}>
                {item.codigo}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to={`/medico/casos/${casoId}`}>Abrir ficha del caso</Link>
        </Button>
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
