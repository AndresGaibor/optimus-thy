import { useRef, type PointerEvent } from 'react';
import type { VistaEcografia } from '../visor/useVistaEcografia';

interface ArrastrePanArgs {
  vista: VistaEcografia | undefined;
  ancho: number;
  alto: number;
  activo?: boolean;
}

interface ArrastrePan {
  limites: { x: number; y: number };
  iniciarArrastre: (evento: PointerEvent<HTMLDivElement>) => void;
  moverArrastre: (evento: PointerEvent<HTMLDivElement>) => void;
  terminarArrastre: (evento: PointerEvent<HTMLDivElement>) => void;
}

/** Arrastre del encuadre con captura de puntero tolerante a entornos sin Pointer Capture. */
export function useArrastrePan({
  vista,
  ancho,
  alto,
  activo = true,
}: ArrastrePanArgs): ArrastrePan {
  const arrastre = useRef<{ x: number; y: number; origen: { x: number; y: number } } | null>(null);
  const dimensionesValidas =
    Number.isFinite(ancho) && ancho > 0 && Number.isFinite(alto) && alto > 0;
  const limites = vista
    ? { x: (ancho * (vista.zoom - 1)) / 2, y: (alto * (vista.zoom - 1)) / 2 }
    : { x: 0, y: 0 };

  const iniciarArrastre = (evento: PointerEvent<HTMLDivElement>) => {
    if (!vista || !activo || !dimensionesValidas || evento.button !== 0) return;
    if ((evento.target as Element).closest('button, [role="button"]')) return;
    arrastre.current = { x: evento.clientX, y: evento.clientY, origen: vista.pan };
    if (typeof evento.currentTarget.setPointerCapture === 'function') {
      evento.currentTarget.setPointerCapture(evento.pointerId);
    }
  };

  const moverArrastre = (evento: PointerEvent<HTMLDivElement>) => {
    const inicio = arrastre.current;
    if (!vista || !inicio) return;
    const rectangulo = evento.currentTarget.getBoundingClientRect();
    if (rectangulo.width <= 0 || rectangulo.height <= 0) return;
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
    const destino = evento.currentTarget;
    if (
      typeof destino.hasPointerCapture === 'function' &&
      typeof destino.releasePointerCapture === 'function' &&
      destino.hasPointerCapture(evento.pointerId)
    ) {
      destino.releasePointerCapture(evento.pointerId);
    }
  };

  return { limites, iniciarArrastre, moverArrastre, terminarArrastre };
}
