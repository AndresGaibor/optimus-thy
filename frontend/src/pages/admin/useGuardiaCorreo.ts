import { useCallback, useMemo, useRef, useState } from 'react';
import type { ExclusionCorreo } from './correoExclusion';

/** Bloqueo compartido por guardar SMTP, guardar plantilla, restaurar y probar. */
export function useGuardiaCorreo(): ExclusionCorreo & { clave: string | null } {
  const reservada = useRef<string | null>(null);
  const [clave, setClave] = useState<string | null>(null);

  const iniciar = useCallback((nueva: string) => {
    if (reservada.current !== null) return false;
    reservada.current = nueva;
    setClave(nueva);
    return true;
  }, []);

  const terminar = useCallback((actual: string) => {
    if (reservada.current !== actual) return;
    reservada.current = null;
    setClave(null);
  }, []);

  const ocupada = useCallback(() => reservada.current !== null, []);

  // La misma instancia alimenta los dos hooks: cambiar su identidad en cada render
  // recrearía sus callbacks y volvería a disparar las cargas.
  return useMemo(
    () => ({ clave, iniciar, terminar, ocupada }),
    [clave, iniciar, terminar, ocupada],
  );
}
