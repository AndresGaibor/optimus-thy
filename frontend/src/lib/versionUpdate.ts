import { recargarPagina } from './recargarPagina';

const CLAVE_RECARGA = 'optimus-recarga-version';
/** Ventana para no encadenar recargas si el fallo de módulos persiste tras actualizar. */
const VENTANA_EVITAR_BUCLE_MS = 30_000;
/** Pausa breve para que la pantalla de actualización se muestre antes de recargar. */
export const DEMORA_RECARGA_VERSION_MS = 700;

function leerUltimaRecarga(): number | null {
  try {
    const valor = window.sessionStorage.getItem(CLAVE_RECARGA);
    if (!valor) return null;
    const instante = Number(valor);
    return Number.isFinite(instante) ? instante : null;
  } catch {
    return null;
  }
}

/** Indica si ya falló una recarga automática reciente; si es así, se ofrece el botón manual. */
export function puedeRecargarAutomaticamente(ahora: number = Date.now()): boolean {
  const ultima = leerUltimaRecarga();
  return ultima === null || ahora - ultima > VENTANA_EVITAR_BUCLE_MS;
}

/** Registra el intento de recarga automática para no repetirlo en bucle. */
export function marcarRecargaAutomatica(ahora: number = Date.now()): void {
  try {
    window.sessionStorage.setItem(CLAVE_RECARGA, String(ahora));
  } catch {
    // Sin almacenamiento de sesión se intenta la recarga aunque no se pueda registrar el intento.
  }
}

/** Programa la recarga automática y devuelve el identificador del temporizador. */
export function programarRecargaAutomatica(demoraMs: number = DEMORA_RECARGA_VERSION_MS): number {
  return window.setTimeout(recargarPagina, demoraMs);
}
