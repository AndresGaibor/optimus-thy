import { useState } from 'react';
import { Button } from '../../../design-system';
import type { ImagenCaso } from '../../../api/imagenes';

interface InferenciaMiniaturaProps {
  imagen: ImagenCaso;
  posicion: number;
  seleccionada: boolean;
  disabled?: boolean;
  onSeleccionar: () => void;
}

/** Miniatura seleccionable de la franja de ecografías de inferencia. */
export function InferenciaMiniatura({
  imagen,
  posicion,
  seleccionada,
  disabled = false,
  onSeleccionar,
}: InferenciaMiniaturaProps) {
  const [fallo, setFallo] = useState(false);

  return (
    <Button
      variant="ghost"
      className="inferencia-thumb"
      data-seleccionada={seleccionada ? 'true' : 'false'}
      aria-pressed={seleccionada}
      aria-label={`Seleccionar ecografía ${posicion}${fallo ? '. Vista no disponible' : ''}`}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onSeleccionar}
    >
      {fallo ? (
        <span className="inferencia-thumb-texto text-caption">Vista no disponible</span>
      ) : (
        <img
          src={imagen.url}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="size-full object-contain"
          onError={() => setFallo(true)}
        />
      )}
    </Button>
  );
}
