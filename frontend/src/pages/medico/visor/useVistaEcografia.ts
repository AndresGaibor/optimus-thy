import { useCallback, useEffect, useState } from 'react';

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2;
export const ZOOM_STEP = 0.25;
export const MIN_AJUSTE = 50;
export const MAX_AJUSTE = 150;
export const PASO_AJUSTE = 5;

export interface LimitesPan {
  x: number;
  y: number;
}

export interface VistaEcografia {
  zoom: number;
  pan: LimitesPan;
  brillo: number;
  contraste: number;
  ajustadoAVentana: boolean;
  restablecido: boolean;
  acercar: (limites: LimitesPan) => void;
  alejar: (limites: LimitesPan) => void;
  ajustarAVentana: () => void;
  restablecer: () => void;
  moverPan: (pan: LimitesPan, limites: LimitesPan) => void;
  reajustarPan: (limites: LimitesPan) => void;
  cambiarBrillo: (brillo: number) => void;
  cambiarContraste: (contraste: number) => void;
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

function limitarPan(pan: LimitesPan, limites: LimitesPan): LimitesPan {
  return {
    x: limitar(pan.x, -Math.max(0, limites.x), Math.max(0, limites.x)),
    y: limitar(pan.y, -Math.max(0, limites.y), Math.max(0, limites.y)),
  };
}

/** Estado de presentación del visor; se reinicia al cambiar de ecografía. */
export function useVistaEcografia(imagenId: string): VistaEcografia {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<LimitesPan>({ x: 0, y: 0 });
  const [brillo, setBrillo] = useState(100);
  const [contraste, setContraste] = useState(100);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setBrillo(100);
    setContraste(100);
  }, [imagenId]);

  const acercar = useCallback(
    (limites: LimitesPan) => {
      const siguiente = limitar(zoom + ZOOM_STEP, MIN_ZOOM, MAX_ZOOM);
      setZoom(siguiente);
      setPan((actual) => limitarPan(actual, limites));
    },
    [zoom],
  );

  const alejar = useCallback(
    (limites: LimitesPan) => {
      const siguiente = limitar(zoom - ZOOM_STEP, MIN_ZOOM, MAX_ZOOM);
      setZoom(siguiente);
      setPan((actual) => (siguiente <= 1 ? { x: 0, y: 0 } : limitarPan(actual, limites)));
    },
    [zoom],
  );

  const ajustarAVentana = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const restablecer = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setBrillo(100);
    setContraste(100);
  }, []);

  const moverPan = useCallback((siguiente: LimitesPan, limites: LimitesPan) => {
    setPan(limitarPan(siguiente, limites));
  }, []);

  const reajustarPan = useCallback((limites: LimitesPan) => {
    setPan((actual) => limitarPan(actual, limites));
  }, []);

  const cambiarBrillo = useCallback((valor: number) => {
    setBrillo(limitar(valor, MIN_AJUSTE, MAX_AJUSTE));
  }, []);

  const cambiarContraste = useCallback((valor: number) => {
    setContraste(limitar(valor, MIN_AJUSTE, MAX_AJUSTE));
  }, []);

  return {
    zoom,
    pan,
    brillo,
    contraste,
    ajustadoAVentana: zoom === 1 && pan.x === 0 && pan.y === 0,
    restablecido: zoom === 1 && pan.x === 0 && pan.y === 0 && brillo === 100 && contraste === 100,
    acercar,
    alejar,
    ajustarAVentana,
    restablecer,
    moverPan,
    reajustarPan,
    cambiarBrillo,
    cambiarContraste,
  };
}
