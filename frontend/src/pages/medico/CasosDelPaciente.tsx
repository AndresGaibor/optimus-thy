import { ChevronRight, FolderOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../../design-system';
import { fechaCorta } from '../../lib/fecha';

export interface CasoResumen {
  id: string;
  codigo: string;
  paciente_id: string;
  creado_en: string;
}

/** Casos del paciente con accesos al caso y, cuando procede, al análisis exacto. */
export function CasosDelPaciente({
  casos,
  puedeAnalizar = true,
  onNavegar,
}: {
  casos: CasoResumen[];
  puedeAnalizar?: boolean;
  onNavegar?: () => void;
}) {
  if (casos.length === 0) {
    return (
      <EmptyState
        as="h3"
        title="Sin casos registrados"
        description="Este paciente aún no tiene casos asociados."
      />
    );
  }

  return (
    <ul className="flex flex-col">
      {casos.map((caso) => (
        <li
          key={caso.id}
          className="flex min-h-16 items-center justify-between gap-3 border-t border-border-subtle py-3 first:border-t-0"
        >
          <div className="flex min-w-0 items-center gap-3">
            <FolderOpen aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{caso.codigo}</p>
              <p className="text-small text-muted-foreground">
                {fechaCorta(caso.creado_en) ?? caso.creado_en}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-1">
            {puedeAnalizar ? (
              <Button asChild variant="secondary" size="sm">
                <Link
                  to={`/medico/pacientes/${caso.paciente_id}/inferencia?caso=${encodeURIComponent(caso.id)}`}
                  aria-label={`Abrir análisis del caso ${caso.codigo}`}
                  onClick={onNavegar}
                >
                  Abrir análisis
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="ghost" size="sm" className="text-primary">
              <Link
                to={`/medico/casos/${caso.id}`}
                aria-label={`Abrir caso ${caso.codigo}`}
                onClick={onNavegar}
              >
                Abrir caso
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
