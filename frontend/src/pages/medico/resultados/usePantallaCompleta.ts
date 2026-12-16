import { useCallback, useEffect, useRef, useState } from 'react';

/** Pantalla completa nativa con detección de disponibilidad y salida segura. */
export function usePantallaCompleta<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [disponible, setDisponible] = useState(false);
  const [activa, setActiva] = useState(false);

  useEffect(() => {
    const elemento = ref.current;
    setDisponible(
      Boolean(
        elemento &&
        typeof elemento.requestFullscreen === 'function' &&
        document.fullscreenEnabled !== false,
      ),
    );
    const alCambiar = () => setActiva(document.fullscreenElement === elemento);
    document.addEventListener('fullscreenchange', alCambiar);
    return () => document.removeEventListener('fullscreenchange', alCambiar);
  }, []);

  const alternar = useCallback(() => {
    const elemento = ref.current;
    if (!elemento || typeof elemento.requestFullscreen !== 'function') return;
    if (document.fullscreenElement === elemento) {
      void document.exitFullscreen?.().catch(() => setActiva(false));
      return;
    }
    void elemento
      .requestFullscreen()
      .then(() => setActiva(true))
      .catch(() => setActiva(false));
  }, []);

  return { ref, disponible, activa, alternar };
}
