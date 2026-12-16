import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import type { ImagenCaso } from '../../../api/imagenes';
import { Button, Label, Select } from '../../../design-system';
import { InferenciaMiniatura } from './InferenciaMiniatura';

interface InferenciaMiniaturasProps {
  imagenes: ImagenCaso[];
  seleccionadaId: string | null;
  disabled?: boolean;
  onSeleccionar: (id: string | null) => void;
}

/** Franja compacta de ecografías con salto directo, anterior/siguiente y desplazamiento de la activa. */
export function InferenciaMiniaturas({
  imagenes,
  seleccionadaId,
  disabled = false,
  onSeleccionar,
}: InferenciaMiniaturasProps) {
  const listaRef = useRef<HTMLDivElement | null>(null);
  const selectorId = useId();
  const indiceActual = imagenes.findIndex((imagen) => imagen.id === seleccionadaId);
  const activo = indiceActual >= 0 ? indiceActual : 0;
  const total = imagenes.length;

  useEffect(() => {
    const activa = listaRef.current?.querySelector<HTMLElement>('[data-seleccionada="true"]');
    activa?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [seleccionadaId, total]);

  if (total <= 1) return null;

  const mover = (indice: number) => {
    if (disabled) return;
    const destino = imagenes[(indice + total) % total];
    if (destino) onSeleccionar(destino.id);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div
        className="resultado-miniaturas-controles"
        role="group"
        aria-label="Navegación de ecografías"
      >
        <span className="sr-only" aria-live="polite">
          Ecografía {activo + 1} de {total}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="size-8"
          aria-label="Ecografía anterior"
          title="Ecografía anterior"
          disabled={disabled || total < 2}
          onClick={() => mover(activo - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="size-8"
          aria-label="Ecografía siguiente"
          title="Ecografía siguiente"
          disabled={disabled || total < 2}
          onClick={() => mover(activo + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
        <Label htmlFor={selectorId} className="text-caption text-muted-foreground">
          Ir a ecografía
        </Label>
        <Select
          id={selectorId}
          className="resultado-ecografia-selector"
          value={seleccionadaId ?? ''}
          disabled={disabled}
          onChange={(evento) => {
            if (evento.currentTarget.value) onSeleccionar(evento.currentTarget.value);
          }}
        >
          {imagenes.map((imagen, indice) => (
            <option key={imagen.id} value={imagen.id}>
              Ecografía {indice + 1}
            </option>
          ))}
        </Select>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => {
            const primera = imagenes[0];
            if (primera) onSeleccionar(primera.id);
          }}
        >
          Primera
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => {
            const ultima = imagenes[total - 1];
            if (ultima) onSeleccionar(ultima.id);
          }}
        >
          Última
        </Button>
      </div>
      <div ref={listaRef} className="inferencia-thumb-strip" aria-label="Ecografías del caso">
        {imagenes.map((imagen, indice) => (
          <InferenciaMiniatura
            key={`${imagen.id}:${imagen.url}`}
            imagen={imagen}
            posicion={indice + 1}
            seleccionada={imagen.id === seleccionadaId}
            disabled={disabled}
            onSeleccionar={() => {
              if (!disabled) onSeleccionar(imagen.id);
            }}
          />
        ))}
      </div>
    </div>
  );
}
