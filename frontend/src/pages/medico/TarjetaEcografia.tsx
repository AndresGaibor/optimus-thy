import { FileText, Maximize2, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ImagenCaso } from '../../api/imagenes';
import type { Inferencia } from '../../api/resultados';
import { Badge, Button, Spinner } from '../../design-system';
import { clasificarResultado } from './resultadosFormato';
import { fechaCorta, horaCorta } from '../../lib/fecha';
import { formatearDimensiones } from './visor/formato';

interface TarjetaEcografiaProps {
  imagen: ImagenCaso;
  posicion: number;
  analizando: string | null;
  puedeAnalizar: boolean;
  onAbrir: (disparador: HTMLButtonElement) => void;
  onAnalizar: () => void;
  /** Último análisis de esta ecografía, si existe. */
  resultado?: Inferencia | undefined;
  onVerResultado?: ((inferenciaId: string) => void) | undefined;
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
  resultado,
  onVerResultado,
  registrarDisparador,
}: TarjetaEcografiaProps) {
  const [fallo, setFallo] = useState(false);
  const dimensiones = formatearDimensiones(imagen.ancho, imagen.alto);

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
        aria-label={`${fallo ? 'Sin vista previa. ' : ''}Abrir visor de la ecografía ${posicion}`}
        onClick={(evento) => onAbrir(evento.currentTarget)}
      >
        {fallo ? (
          <span className="visor-gallery-fallback">Sin vista previa</span>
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
        <h3 className="visor-gallery-position">
          {fechaCorta(imagen.creado_en) ?? `Ecografía ${posicion}`}
          {horaCorta(imagen.creado_en) ? ` · ${horaCorta(imagen.creado_en)}` : ''}
        </h3>
        <p className="visor-gallery-data">
          {imagen.formato.toUpperCase()}
          {dimensiones === 'No disponible' ? '' : ` · ${dimensiones}`}
        </p>
        {analizando === imagen.id ? (
          <Badge tone="info">Analizando…</Badge>
        ) : resultado ? (
          <Badge tone={clasificarResultado(resultado.resultado).tono}>
            {clasificarResultado(resultado.resultado).texto}
          </Badge>
        ) : (
          <p className="visor-gallery-data">Sin analizar</p>
        )}
        <div className="visor-gallery-actions">
          {resultado && onVerResultado ? (
            <Button size="sm" onClick={() => onVerResultado(resultado.id)}>
              <FileText aria-hidden="true" />
              Ver resultado
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={(evento) => onAbrir(evento.currentTarget)}>
            <Maximize2 aria-hidden="true" />
            Abrir visor
          </Button>
          {analizando === imagen.id ? (
            <Spinner size="sm" label={`Analizando la ecografía ${posicion}`} />
          ) : (
            <Button
              variant={resultado ? 'ghost' : 'secondary'}
              size="sm"
              onClick={onAnalizar}
              disabled={!puedeAnalizar || analizando !== null}
            >
              <Sparkles aria-hidden="true" />
              {resultado ? 'Analizar de nuevo' : 'Analizar'}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
