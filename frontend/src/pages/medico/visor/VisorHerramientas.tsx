import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '../../../design-system';
import { MAX_ZOOM, MIN_ZOOM } from './useVistaEcografia';

interface VisorHerramientasProps {
  zoom: number;
  ajustadoAVentana: boolean;
  restablecido: boolean;
  posicion: number;
  total: number;
  ajustesAbiertos: boolean;
  onAcercar: () => void;
  onAlejar: () => void;
  onAjustarAVentana: () => void;
  onRestablecer: () => void;
  onAnterior: () => void;
  onSiguiente: () => void;
  onAjustes: () => void;
}

/** Barra de herramientas del visor con ampliación, encuadre y navegación. */
export function VisorHerramientas({
  zoom,
  ajustadoAVentana,
  restablecido,
  posicion,
  total,
  ajustesAbiertos,
  onAcercar,
  onAlejar,
  onAjustarAVentana,
  onRestablecer,
  onAnterior,
  onSiguiente,
  onAjustes,
}: VisorHerramientasProps) {
  return (
    <div className="visor-toolbar" role="toolbar" aria-label="Herramientas del visor">
      <div className="visor-toolbar-group" role="group" aria-label="Ampliación">
        <Button
          variant="ghost"
          size="icon"
          className="visor-control"
          aria-label="Alejar imagen"
          title="Alejar"
          onClick={onAlejar}
          disabled={zoom <= MIN_ZOOM}
        >
          <ZoomOut aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="visor-control"
          aria-label="Acercar imagen"
          title="Acercar"
          onClick={onAcercar}
          disabled={zoom >= MAX_ZOOM}
        >
          <ZoomIn aria-hidden="true" />
        </Button>
        <span className="visor-context" aria-live="polite">
          {Math.round(zoom * 100)} %
        </span>
      </div>

      <span className="visor-divider" aria-hidden="true" />

      <div className="visor-toolbar-group" role="group" aria-label="Encuadre">
        <Button
          variant="ghost"
          size="icon"
          className="visor-control"
          aria-label="Ajustar a ventana"
          title="Ajustar a ventana"
          onClick={onAjustarAVentana}
          disabled={ajustadoAVentana}
        >
          <Scan aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="visor-control"
          aria-label="Restablecer ajustes"
          title="Restablecer ajustes"
          onClick={onRestablecer}
          disabled={restablecido}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      </div>

      <span className="visor-divider" aria-hidden="true" />

      <div className="visor-toolbar-group" role="group" aria-label="Navegación de ecografías">
        <Button
          variant="ghost"
          size="icon"
          className="visor-control"
          aria-label="Anterior"
          title="Anterior"
          onClick={onAnterior}
          disabled={posicion <= 1}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span className="visor-context" aria-live="polite">
          {posicion} / {total}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="visor-control"
          aria-label="Siguiente"
          title="Siguiente"
          onClick={onSiguiente}
          disabled={posicion >= total}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>

      <Button
        variant="ghost"
        size="icon"
        className="visor-control visor-solo-compacto"
        aria-label="Ajustes de visualización"
        aria-expanded={ajustesAbiertos}
        data-activo={ajustesAbiertos ? 'true' : 'false'}
        onClick={onAjustes}
      >
        <SlidersHorizontal aria-hidden="true" />
      </Button>
    </div>
  );
}
