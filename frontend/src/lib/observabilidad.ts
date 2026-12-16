import { API_URL } from '../api/client';

const VENTANA_DEDUP_MS = 5000;
const MAX_HUELLAS = 50;
const ultimosEnvios = new Map<string, number>();

const UUID_RE =
  /\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(?=\/|$)/g;

export interface DatosErrorFrontend {
  mensaje: string;
  tipo?: string;
  traza?: string;
  ruta?: string;
}

export interface ReporteErrorFrontend {
  mensaje: string;
  tipo?: string;
  traza?: string;
  ruta?: string;
}

/** Ruta sin query/fragmento y con UUID dinámicos reemplazados por `:id`. */
export function normalizarRuta(ruta: string | undefined): string | undefined {
  if (!ruta) return undefined;
  const soloRuta = ruta.split('?')[0]?.split('#')[0] ?? '/';
  if (!soloRuta.startsWith('/')) return undefined;
  return soloRuta.replace(UUID_RE, '/:id').slice(0, 255);
}

function recortar(texto: string | undefined, limite: number): string | undefined {
  if (!texto) return undefined;
  const limpio = texto.trim();
  return limpio ? limpio.slice(0, limite) : undefined;
}

export function crearReporteError(datos: DatosErrorFrontend): ReporteErrorFrontend {
  const mensaje = recortar(datos.mensaje, 500) ?? 'Error inesperado';
  const tipo = recortar(datos.tipo, 128);
  const traza = recortar(datos.traza, 4000);
  const rutaReferencia =
    datos.ruta ?? (typeof window !== 'undefined' ? window.location.pathname : undefined);
  const ruta = normalizarRuta(rutaReferencia);
  return {
    mensaje,
    ...(tipo ? { tipo } : {}),
    ...(traza ? { traza } : {}),
    ...(ruta ? { ruta } : {}),
  };
}

/** Envía un error del navegador al backend; nunca lanza ni bloquea la interfaz. */
export function reportarError(datos: DatosErrorFrontend): void {
  if (typeof window === 'undefined') return;
  const reporte = crearReporteError(datos);
  const huella = `${reporte.tipo ?? ''}|${reporte.mensaje}|${reporte.ruta ?? ''}`;
  const ahora = Date.now();
  const anterior = ultimosEnvios.get(huella);
  if (anterior !== undefined && ahora - anterior < VENTANA_DEDUP_MS) return;
  ultimosEnvios.set(huella, ahora);
  if (ultimosEnvios.size > MAX_HUELLAS) {
    const masAntiguo = ultimosEnvios.keys().next().value;
    if (masAntiguo !== undefined) ultimosEnvios.delete(masAntiguo);
  }
  try {
    void fetch(`${API_URL}/observabilidad/errores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify(reporte),
    }).catch(() => undefined);
  } catch {
    // El reporte es best-effort: un fallo aquí no puede romper la aplicación.
  }
}

let capturaInstalada = false;

/** Captura errores globales de ventana y promesas rechazadas sin manejar. */
export function instalarCapturaErrores(): void {
  if (capturaInstalada || typeof window === 'undefined') return;
  capturaInstalada = true;
  window.addEventListener('error', (evento) => {
    const error = evento.error instanceof Error ? evento.error : undefined;
    reportarError({
      mensaje: error?.message || evento.message || 'Error de script',
      tipo: error?.name || 'Error',
      ...(error?.stack ? { traza: error.stack } : {}),
    });
  });
  window.addEventListener('unhandledrejection', (evento) => {
    const motivo = evento.reason;
    if (motivo instanceof Error) {
      reportarError({
        mensaje: motivo.message || 'Promesa rechazada',
        tipo: motivo.name || 'UnhandledRejection',
        ...(motivo.stack ? { traza: motivo.stack } : {}),
      });
      return;
    }
    reportarError({
      mensaje: typeof motivo === 'string' ? motivo : 'Promesa rechazada sin detalle',
      tipo: 'UnhandledRejection',
    });
  });
}
