import { useEffect, useState } from 'react';

/** Indica si el viewport está por debajo del punto de corte `sm`. */
export function useEsMovil(): boolean {
  const [movil, setMovil] = useState(false);
  useEffect(() => {
    const consulta = window.matchMedia?.('(max-width: 639px)');
    if (!consulta) return;
    const actualizar = () => setMovil(consulta.matches);
    actualizar();
    consulta.addEventListener('change', actualizar);
    return () => consulta.removeEventListener('change', actualizar);
  }, []);
  return movil;
}
