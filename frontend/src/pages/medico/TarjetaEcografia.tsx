import { Maximize2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import { Button, Spinner } from '../../design-system';
import { formatearDimensiones, formatearFecha } from './visor/formato';

interface TarjetaEcografiaProps {
  imagen: ImagenCaso;
  posicion: number;
  analizando: string | null;
  puedeAnalizar: boolean;
  onAbrir: (disparador: HTMLButtonElement) => void;
  onAnalizar: () => void;
  registrarDisparador: (id: string, elemento: HTMLButtonElement | null) => void;
}

/** Tarjeta de una ecografía con miniatura accesible y acciones diferenciadas. */
export function TarjetaEcografia({
  imagen,
  posicion,
  analizando,
  puedeAnalizar,
  onAbrir,
  onAnalizar,
  registrarDisparador,
}: TarjetaEcografiaProps) {
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    setFallo(false);
  }, [imagen.url]);

  return (
    <article className="visor-gallery-card">
      <Button
        ref={(elemento) => registrarDisparador(imagen.id, elemento)}
        type="button"
        variant="ghost"
        className="visor-gallery-thumb"
        aria-label={`Abrir visor de la ecografía ${posicion}`}
        onClick={(evento) => onAbrir(evento.currentTarget)}
      >
        {fallo ? (
          <span className="visor-gallery-fallback">Vista previa no disponible</span>
        ) : (
          <img
            src={imagen.url}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="visor-gallery-image"
            onError={() => setFallo(true)}
          />
        )}
      </Button>
      <div className="visor-gallery-info">
        <h3 className="visor-gallery-position">Ecografía {posicion}</h3>
        <p className="visor-gallery-data">
          {imagen.formato.toUpperCase()} · {formatearDimensiones(imagen.ancho, imagen.alto)}
        </p>
        <p className="visor-gallery-data">{formatearFecha(imagen.creado_en)}</p>
        <div className="visor-gallery-actions">
          <Button variant="outline" size="sm" onClick={(evento) => onAbrir(evento.currentTarget)}>
            <Maximize2 aria-hidden="true" />
            Abrir visor
          </Button>
          {analizando === imagen.id ? (
            <Spinner size="sm" label={`Analizando la ecografía ${posicion}`} />
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={onAnalizar}
              disabled={!puedeAnalizar || analizando !== null}
            >
              <Sparkles aria-hidden="true" />
              Analizar
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
