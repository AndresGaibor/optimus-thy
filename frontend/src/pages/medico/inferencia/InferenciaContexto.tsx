import { Link } from 'react-router-dom';
import { Button, Select } from '../../../design-system';
import type { CasoResumen } from '../../../api/pacientes';
import type { EstadoConsentimiento } from '../casoUtils';
import { fecha } from './compartidos';

interface InferenciaContextoProps {
  pacienteCodigo: string;
  casos: CasoResumen[];
  casoId: string;
  onCambiarCaso: (id: string) => void;
  cambiarBloqueado: boolean;
  consentimiento: EstadoConsentimiento;
}

const CONSENTIMIENTO: Record<EstadoConsentimiento, { texto: string; clase: string }> = {
  cargando: { texto: 'Verificando', clase: 'text-muted-foreground' },
  vigente: { texto: 'Vigente', clase: 'text-success' },
  no_vigente: { texto: 'No vigente', clase: 'text-warning' },
  sin_verificar: { texto: 'Sin verificar', clase: 'text-warning' },
};

/** Banda única con paciente, caso clínico y consentimiento de atención. */
export function InferenciaContexto({
  pacienteCodigo,
  casos,
  casoId,
  onCambiarCaso,
  cambiarBloqueado,
  consentimiento,
}: InferenciaContextoProps) {
  const estado = CONSENTIMIENTO[consentimiento];

  return (
    <section className="grid grid-cols-1 divide-y divide-border rounded-card border border-border bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
      <div className="flex flex-col gap-2 p-4 sm:p-5">
        <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
          Paciente
        </p>
        <p className="text-lg font-semibold text-foreground">{pacienteCodigo}</p>
        <Button
          asChild
          variant="link"
          size="sm"
          className="h-auto self-start px-0"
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
      <div className="flex flex-col gap-2 p-4 sm:p-5">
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
          {casos.map((caso) => (
            <option key={caso.id} value={caso.id}>
              {caso.codigo} · {fecha(caso.creado_en)}
            </option>
          ))}
        </Select>
        {cambiarBloqueado ? (
          <p className="text-small text-warning">Hay una operación en curso.</p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 p-4 sm:p-5">
        <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
          Consentimiento de atención
        </p>
        <p className={`text-sm font-semibold ${estado.clase}`}>{estado.texto}</p>
        <Button asChild variant="link" size="sm" className="h-auto self-start px-0">
          <Link to={`/medico/casos/${casoId}?tab=consentimientos`}>Consultar</Link>
        </Button>
      </div>
    </section>
  );
}
