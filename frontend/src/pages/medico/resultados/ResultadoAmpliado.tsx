import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useRef, type PointerEvent } from 'react';
import type { NoduloInferencia } from '../../../api/resultados';
import { Button, Dialog } from '../../../design-system';
import { useVistaEcografia } from '../visor/useVistaEcografia';
import { Anotaciones } from './ResultadoAnotaciones';
import { ETIQUETAS, type TipoArtefacto } from './resultadoArtefactosTipos';
import type { MotivoErrorImagen } from './resultadoVistas';

interface ResultadoAmpliadoProps {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  tipo: TipoArtefacto;
  indiceNodulo: number | null | undefined;
  ancho: number;
  alto: number;
  url: string;
  error: boolean;
  motivoError?: MotivoErrorImagen | null | undefined;
  onError: () => void;
  anotaciones?:
    | {
        ancho: number;
        alto: number;
        nodulos: NoduloInferencia[];
        indiceSeleccionado: number | null | undefined;
        mostrar: boolean;
      }
    | undefined;
}

/**
 * Vista ampliada de la representación visible, con zoom y desplazamiento compartidos.
 *
 * ## Cuándo usarlo
 * Cuando el médico necesita inspeccionar con zoom la representación ya validada del visor.
 * ## Cuándo no usarlo
 * No sustituye al visor principal ni cambia la representación o el nódulo activos.
 * ## Anatomía
 * Diálogo ancho, barra de zoom/restablecer y lienzo con la misma geometría del visor.
 * ## Accesibilidad
 * Conserva foco, Escape, nombres accesibles de zoom y porcentaje anunciado; el arrastre ignora
 * controles interactivos.
 * ## Responsive
 * El lienzo ocupa el ancho disponible con alto acotado a la ventana; el diálogo gestiona scroll.
 */
export function ResultadoAmpliado({
  abierto,
  onOpenChange,
  tipo,
  indiceNodulo,
  ancho,
  alto,
  url,
  error,
  motivoError,
  onError,
  anotaciones,
}: ResultadoAmpliadoProps) {
  const vista = useVistaEcografia(`${tipo}:${url}`);
  const arrastre = useRef<{ x: number; y: number; origen: { x: number; y: number } } | null>(null);
  const dimensionesValidas =
    Number.isFinite(ancho) && ancho > 0 && Number.isFinite(alto) && alto > 0;
  const limites = {
    x: (ancho * (vista.zoom - 1)) / 2,
    y: (alto * (vista.zoom - 1)) / 2,
  };
  const anchoVisible = ancho / vista.zoom;
  const altoVisible = alto / vista.zoom;
  const viewBox = dimensionesValidas
    ? `${(ancho - anchoVisible) / 2 - vista.pan.x / vista.zoom} ${(alto - altoVisible) / 2 - vista.pan.y / vista.zoom} ${anchoVisible} ${altoVisible}`
    : undefined;
  const conNodulo = tipo === 'mascara' || tipo === 'mgac';
  const etiqueta = `${ETIQUETAS[tipo]}${conNodulo && indiceNodulo != null ? ` del nódulo ${indiceNodulo}` : ''}`;
  const mensajeError =
    motivoError === 'permiso'
      ? 'No tienes permiso para ver esta imagen o el enlace expiró.'
      : motivoError === 'ausente'
        ? 'El recurso ya no está disponible para este análisis.'
        : 'No se pudo cargar el recurso ampliado.';

  const iniciarArrastre = (evento: PointerEvent<HTMLDivElement>) => {
    if (evento.button !== 0 || !dimensionesValidas) return;
    if ((evento.target as HTMLElement).closest('button, [role="button"]')) return;
    arrastre.current = { x: evento.clientX, y: evento.clientY, origen: vista.pan };
    evento.currentTarget.setPointerCapture(evento.pointerId);
  };

  const moverArrastre = (evento: PointerEvent<HTMLDivElement>) => {
    const inicio = arrastre.current;
    if (!inicio) return;
    const rectangulo = evento.currentTarget.getBoundingClientRect();
    vista.moverPan(
      {
        x: inicio.origen.x + ((evento.clientX - inicio.x) * ancho) / rectangulo.width,
        y: inicio.origen.y + ((evento.clientY - inicio.y) * alto) / rectangulo.height,
      },
      limites,
    );
  };

  const terminarArrastre = (evento: PointerEvent<HTMLDivElement>) => {
    arrastre.current = null;
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) {
      evento.currentTarget.releasePointerCapture(evento.pointerId);
    }
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={onOpenChange}
      title={etiqueta}
      description="Vista ampliada de la representación seleccionada."
      size="wide"
    >
      <div className="flex flex-col gap-3">
        <div className="visor-toolbar" role="toolbar" aria-label="Zoom del visor ampliado">
          <Button
            variant="ghost"
            size="icon"
            className="visor-control"
            aria-label="Alejar imagen"
            onClick={() => vista.alejar(limites)}
            disabled={!dimensionesValidas || vista.zoom <= 0.5}
          >
            <ZoomOut aria-hidden="true" />
          </Button>
          <span className="visor-context" aria-live="polite">
            {Math.round(vista.zoom * 100)} %
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="visor-control"
            aria-label="Acercar imagen"
            onClick={() => vista.acercar(limites)}
            disabled={!dimensionesValidas || vista.zoom >= 2}
          >
            <ZoomIn aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="visor-control"
            aria-label="Restablecer zoom"
            onClick={vista.restablecer}
            disabled={vista.restablecido}
          >
            <RotateCcw aria-hidden="true" />
            Restablecer zoom
          </Button>
        </div>
        {error ? (
          <p className="text-sm text-muted-foreground" role="alert">
            {mensajeError}
          </p>
        ) : (
          <div
            className="resultado-lienzo resultado-lienzo-ampliado visor-clinical"
            onPointerDown={iniciarArrastre}
            onPointerMove={moverArrastre}
            onPointerUp={terminarArrastre}
            onPointerCancel={terminarArrastre}
            onLostPointerCapture={terminarArrastre}
          >
            {anotaciones && viewBox ? (
              <Anotaciones
                {...anotaciones}
                viewBox={viewBox}
                url={url}
                onSeleccionarIndice={undefined}
                onError={onError}
              />
            ) : dimensionesValidas && viewBox ? (
              <svg
                className="resultado-lienzo-svg"
                viewBox={viewBox}
                role="img"
                aria-label={`Vista ampliada: ${etiqueta}`}
              >
                <image href={url} x={0} y={0} width={ancho} height={alto} onError={onError} />
              </svg>
            ) : (
              <img
                src={url}
                alt={`Vista ampliada: ${etiqueta}`}
                className="resultado-lienzo-imagen"
                draggable={false}
                onError={onError}
              />
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
