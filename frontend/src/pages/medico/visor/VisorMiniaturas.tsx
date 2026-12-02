import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../design-system';
import type { ImagenCaso } from '../../../api/imagenes';

interface VisorMiniaturasProps {
  /** Ecografías en el orden del listado. */
  imagenes: ImagenCaso[];
  /** Imagen seleccionada por id. */
  seleccionadaId: string;
  /** Cambia la imagen visible. */
  onSeleccionar: (id: string) => void;
}

function Miniatura({
  imagen,
  posicion,
  seleccionada,
  onSeleccionar,
}: {
  imagen: ImagenCaso;
  posicion: number;
  seleccionada: boolean;
  onSeleccionar: () => void;
}) {
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    setFallo(false);
  }, [imagen.url]);

  return (
    <Button
      type="button"
      variant="ghost"
      className="visor-thumb"
      data-seleccionada={seleccionada ? 'true' : 'false'}
      aria-pressed={seleccionada}
      aria-label={`Ecografía ${posicion}${seleccionada ? ', seleccionada' : ''}`}
      onClick={onSeleccionar}
    >
      {fallo ? (
        <span className="visor-thumb-fallback">Vista no disponible</span>
      ) : (
        <img
          src={imagen.url}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="visor-thumb-image"
          onError={() => setFallo(true)}
        />
      )}
      <span className="visor-thumb-label">
        {posicion} · {imagen.formato.toUpperCase()}
      </span>
    </Button>
  );
}

/** Franja lateral o inferior con todas las ecografías del caso. */
export function VisorMiniaturas({ imagenes, seleccionadaId, onSeleccionar }: VisorMiniaturasProps) {
  const lista = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const activa = lista.current?.querySelector<HTMLElement>('[data-seleccionada="true"]');
    if (typeof activa?.scrollIntoView === 'function') {
      activa.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [seleccionadaId]);

  return (
    <section className="visor-thumbs" aria-label="Ecografías del visor">
      <h3 className="visor-thumbs-title">Ecografías ({imagenes.length})</h3>
      <div ref={lista} className="visor-thumbs-list">
        {imagenes.map((imagen, posicion) => (
          <Miniatura
            key={imagen.id}
            imagen={imagen}
            posicion={posicion + 1}
            seleccionada={imagen.id === seleccionadaId}
            onSeleccionar={() => onSeleccionar(imagen.id)}
          />
        ))}
      </div>
    </section>
  );
}
