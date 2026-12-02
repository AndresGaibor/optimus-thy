import { Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../design-system';
import { hashAbreviado } from './modelosIA';

type EstadoCopia = 'inactivo' | 'copiado' | 'error';

interface HashCopiableProps {
  /** Hash completo que se copia y se abrevia en pantalla. */
  hash: string;
  /** Nombre y versión que identifican el hash en el texto accesible. */
  etiqueta: string;
}

/**
 * SHA-256 abreviado con acción para copiar el valor completo.
 *
 * ## Cuándo usarlo
 * En el panel del modelo activo y en cada fila de versiones registradas.
 * ## Cuándo no usarlo
 * No para hashes distintos del SHA-256 de pesos ni para textos que no se copian.
 * ## Anatomía
 * Hash monoespaciado abreviado, botón de copia con icono y aviso oculto del resultado.
 * ## Accesibilidad
 * El botón se nombra con el modelo; el resultado se anuncia con `role="status"` y el error
 * también se muestra en texto visible.
 * ## Responsive
 * Se mantiene en una línea dentro de la celda; el hash es el único elemento que no se corta.
 */
export function HashCopiable({ hash, etiqueta }: HashCopiableProps) {
  const [estado, setEstado] = useState<EstadoCopia>('inactivo');
  const temporizador = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(hash);
      setEstado('copiado');
    } catch {
      setEstado('error');
    }
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setEstado('inactivo'), 2500);
  };

  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <span className="font-mono text-small text-foreground" title={hash}>
        {hashAbreviado(hash)}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-7 shrink-0"
        onClick={() => void copiar()}
        aria-label={`Copiar SHA-256 completo de ${etiqueta}`}
      >
        <Copy aria-hidden="true" className="size-3.5" />
      </Button>
      <span role="status" className="sr-only">
        {estado === 'copiado'
          ? `SHA-256 de ${etiqueta} copiado.`
          : estado === 'error'
            ? 'No se pudo copiar el SHA-256.'
            : ''}
      </span>
      {estado === 'error' ? (
        <span className="text-small text-danger">No se pudo copiar</span>
      ) : null}
    </span>
  );
}
