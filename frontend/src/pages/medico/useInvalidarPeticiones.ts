import { useEffect } from 'react';

/** Invalida las respuestas en vuelo al desmontar el hook que las lanzó. */
export function useInvalidarPeticiones(peticiones: { current: Record<string, number> }) {
  useEffect(
    () => () => {
      for (const clave of Object.keys(peticiones.current)) peticiones.current[clave]! += 1;
    },
    [peticiones],
  );
}
