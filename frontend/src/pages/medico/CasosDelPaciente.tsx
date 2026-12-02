import { ChevronRight, FolderOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../../design-system';
import { fechaCorta } from '../../lib/fecha';

export interface CasoResumen {
  id: string;
  codigo: string;
  creado_en: string;
}

/** Casos del paciente como lista compacta con acceso a cada caso. */
export function CasosDelPaciente({ casos }: { casos: CasoResumen[] }) {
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
          <Button asChild variant="ghost" size="sm" className="shrink-0 text-primary">
            <Link to={`/medico/casos/${caso.id}`} aria-label={`Abrir caso ${caso.codigo}`}>
              Abrir caso
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}
