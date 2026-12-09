import { Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '../../design-system';

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {titulo}
      </h3>
      <dl className="divide-y divide-border">{children}</dl>
    </section>
  );
}

export function Campo({ nombre, valor }: { nombre: string; valor: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-3">
      <dt className="text-muted-foreground sm:w-40 sm:shrink-0">{nombre}</dt>
      <dd className="min-w-0 break-words text-foreground">{valor}</dd>
    </div>
  );
}

/** Dato ausente que sí importa para la trazabilidad, con el motivo a la vista. */
export function NoRegistrado({ contexto }: { contexto: string }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-muted-foreground">No registrado</span>
      <span className="text-small text-muted-foreground">{contexto}</span>
    </span>
  );
}

/** Identificador completo del recurso con acción de copia; el panel lo muestra entero. */
export function IdentificadorCopiable({ valor }: { valor: string }) {
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
    window.setTimeout(() => setCopiado(false), 2500);
  };

  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      <code className="break-all font-mono text-small">{valor}</code>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        onClick={() => void copiar()}
        aria-label={`Copiar identificador ${valor}`}
      >
        <Copy aria-hidden="true" className="size-3.5" />
      </Button>
      <span role="status" className="sr-only">
        {copiado ? 'Identificador copiado.' : ''}
      </span>
    </span>
  );
}
