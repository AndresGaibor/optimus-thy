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
      aria-label={`Seleccionar ecografía ${posicion}${fallo ? '. Sin vista' : ''}`}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onSeleccionar}
    >
      {fallo ? (
        <span className="inferencia-thumb-texto text-caption">Sin vista</span>
      ) : (
        <img
          src={imagen.url}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="inferencia-thumb-imagen"
          onError={() => setFallo(true)}
        />
      )}
      <span className="inferencia-thumb-etiqueta">Ecografía {posicion}</span>
    </Button>
  );
}
