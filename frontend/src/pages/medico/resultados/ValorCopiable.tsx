import { Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../design-system';

interface ValorCopiableProps {
  valor: string;
  /** Nombre accesible del dato que se copia. */
  etiqueta: string;
}

/** Valor técnico completo con acción de copiar y anuncio accesible del resultado. */
export function ValorCopiable({ valor, etiqueta }: ValorCopiableProps) {
  const [estado, setEstado] = useState<'inactivo' | 'copiado' | 'error'>('inactivo');
  const temporizador = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(valor);
      setEstado('copiado');
    } catch {
      setEstado('error');
    }
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setEstado('inactivo'), 2500);
  };

  return (
    <span className="inline-flex min-w-0 items-start gap-1">
      <span className="min-w-0 break-all font-mono text-small text-foreground">{valor}</span>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        onClick={() => void copiar()}
        aria-label={`Copiar ${etiqueta}`}
      >
        <Copy aria-hidden="true" className="size-3.5" />
      </Button>
      <span role="status" className="sr-only">
        {estado === 'copiado'
          ? `${etiqueta} copiado.`
          : estado === 'error'
            ? `No se pudo copiar ${etiqueta}.`
            : ''}
      </span>
      {estado === 'error' ? (
        <span className="text-small text-danger">No se pudo copiar</span>
      ) : null}
    </span>
  );
}
