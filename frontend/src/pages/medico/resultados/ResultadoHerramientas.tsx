import { Columns2, Expand, Maximize2, RotateCcw, Shrink, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '../../../design-system';
import { MAX_ZOOM, MIN_ZOOM } from '../visor/useVistaEcografia';

interface ResultadoHerramientasProps {
  zoom: number;
  restablecido: boolean;
  ampliable: boolean;
  comparando: boolean;
  puedeComparar: boolean;
  identificacionEcografia?: { indice: number; total: number } | undefined;
  onAlejar: () => void;
  onAcercar: () => void;
  onRestablecer: () => void;
  onAmpliar: () => void;
  onAlternarComparar: () => void;
  pantallaCompletaDisponible?: boolean;
  enPantallaCompleta?: boolean;
  onAlternarPantallaCompleta?: () => void;
}

/**
 * ## Cuándo usarlo
 * En la barra del visor principal de resultados para ampliar, comparar y encuadrar la ecografía.
 * ## Cuándo no usarlo
 * No sustituye las herramientas del visor de ecografías del caso ni la selección de nódulos.
 * ## Anatomía
 * Zoom con porcentaje, restablecer, comparación original/superposición, vista ampliada y pantalla
 * completa nativa; la identificación de la ecografía aparece en pantalla completa.
 * ## Accesibilidad
 * La barra es un `toolbar` etiquetado; cada icono conserva `aria-label` y `title`; el estado de
 * comparación se expone con `aria-pressed` y el porcentaje con `aria-live`.
 * ## Responsive
 * Envuelve sus grupos sin desbordar; los botones conservan el tamaño mínimo de control.
 */
export function ResultadoHerramientas({
  zoom,
  restablecido,
  ampliable,
  comparando,
  puedeComparar,
  identificacionEcografia,
  onAlejar,
  onAcercar,
  onRestablecer,
  onAmpliar,
  onAlternarComparar,
  pantallaCompletaDisponible = false,
  enPantallaCompleta = false,
  onAlternarPantallaCompleta,
}: ResultadoHerramientasProps) {
  return (
    <div
      className="resultado-visor-herramientas"
      role="toolbar"
      aria-label="Herramientas del visor"
    >
      {identificacionEcografia ? (
        <span className="resultado-ecografia-actual" aria-live="polite">
          Ecografía {identificacionEcografia.indice} de {identificacionEcografia.total}
        </span>
      ) : null}
      <div className="flex items-center gap-1" role="group" aria-label="Ampliación">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Alejar imagen"
          title="Alejar"
          disabled={zoom <= MIN_ZOOM}
          onClick={onAlejar}
        >
          <ZoomOut aria-hidden="true" />
        </Button>
        <span className="text-small tabular-nums text-muted-foreground" aria-live="polite">
          {Math.round(zoom * 100)} %
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Acercar imagen"
          title="Acercar"
          disabled={zoom >= MAX_ZOOM}
          onClick={onAcercar}
        >
          <ZoomIn aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Restablecer zoom"
          title="Restablecer zoom"
          disabled={restablecido}
          onClick={onRestablecer}
        >
          <RotateCcw aria-hidden="true" />
        </Button>
      </div>
      {puedeComparar ? (
        <Button
          variant={comparando ? 'secondary' : 'ghost'}
          size="icon"
          className="size-8"
          aria-label="Comparar original y superposición"
          title="Comparar original y superposición"
          aria-pressed={comparando}
          onClick={onAlternarComparar}
        >
          <Columns2 aria-hidden="true" />
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="icon"
        className="size-8"
        aria-label="Ampliar visor"
        title="Ampliar visor"
        disabled={!ampliable}
        onClick={onAmpliar}
      >
        <Maximize2 aria-hidden="true" />
      </Button>
      {pantallaCompletaDisponible && onAlternarPantallaCompleta ? (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={enPantallaCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}
          title={enPantallaCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}
          aria-pressed={enPantallaCompleta}
          onClick={onAlternarPantallaCompleta}
        >
          {enPantallaCompleta ? <Shrink aria-hidden="true" /> : <Expand aria-hidden="true" />}
        </Button>
      ) : null}
    </div>
  );
}
