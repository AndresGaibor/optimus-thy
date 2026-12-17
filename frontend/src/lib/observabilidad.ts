import { API_URL } from '../api/client';

const VENTANA_DEDUP_MS = 5000;
const MAX_HUELLAS = 50;
const ultimosEnvios = new Map<string, number>();
const VERSION_APP = import.meta.env.VITE_APP_VERSION ?? '0.1.0';
const TAGS_RECURSO: Record<string, true> = {
  IMG: true,
  SCRIPT: true,
  LINK: true,
  VIDEO: true,
  AUDIO: true,
  SOURCE: true,
};

const RUTAS_RECURSO_IGNORADAS = ['/beacon.min.js/', '/cdn-cgi/'];

const UUID_RE =
  /\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}(?=\/|$)/g;

export type SeveridadError = 'error' | 'warning';

export interface DatosErrorFrontend {
  mensaje: string;
  tipo?: string;
  traza?: string;
  ruta?: string;
  metodo?: string;
  severidad?: SeveridadError;
  componente?: string;
  codigoHttp?: number;
  codigoError?: string;
  contexto?: Record<string, unknown>;
}

export interface ReporteErrorFrontend {
  mensaje: string;
  tipo?: string;
  traza?: string;
  ruta?: string;
  metodo?: string;
  severidad?: SeveridadError;
  componente?: string;
  codigo_http?: number;
  codigo_error?: string;
  version_app?: string;
  contexto?: Record<string, unknown>;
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

function normalizarContexto(
  contexto: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!contexto) return undefined;
  const entradas = Object.entries(contexto).filter(([, valor]) => valor !== undefined);
  return entradas.length > 0 ? Object.fromEntries(entradas) : undefined;
}

export function crearReporteError(datos: DatosErrorFrontend): ReporteErrorFrontend {
  const mensaje = recortar(datos.mensaje, 500) ?? 'Error inesperado';
  const tipo = recortar(datos.tipo, 128);
  const traza = recortar(datos.traza, 4000);
  const rutaReferencia =
    datos.ruta ?? (typeof window !== 'undefined' ? window.location.pathname : undefined);
  const ruta = normalizarRuta(rutaReferencia);
  const metodo = recortar(datos.metodo, 8)?.toUpperCase();
  const componente = recortar(datos.componente, 32);
  const codigoError = recortar(datos.codigoError, 128);
  const contexto = normalizarContexto(datos.contexto);
  return {
    mensaje,
    ...(tipo ? { tipo } : {}),
    ...(traza ? { traza } : {}),
    ...(ruta ? { ruta } : {}),
    ...(metodo ? { metodo } : {}),
    severidad: datos.severidad ?? 'error',
    ...(componente ? { componente } : {}),
    ...(datos.codigoHttp ? { codigo_http: datos.codigoHttp } : {}),
    ...(codigoError ? { codigo_error: codigoError } : {}),
    version_app: VERSION_APP,
    ...(contexto ? { contexto } : {}),
  };
}

/** Envía un error del navegador al backend; nunca lanza ni bloquea la interfaz. */
export function reportarError(datos: DatosErrorFrontend): void {
  if (typeof window === 'undefined') return;
  const reporte = crearReporteError(datos);
  const huella = [
    reporte.severidad ?? 'error',
    reporte.componente ?? '',
    reporte.tipo ?? '',
    reporte.mensaje,
    reporte.ruta ?? '',
    reporte.codigo_http ?? '',
    reporte.codigo_error ?? '',
  ].join('|');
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

function esEventoDeRecurso(evento: Event): evento is Event & { target: HTMLElement } {
  return !(evento instanceof ErrorEvent) && evento.target instanceof HTMLElement;
}

let capturaConsolaInstalada = false;

function describirArgumentoConsola(valor: unknown): string {
  if (valor === undefined || valor === null) return '';
  if (typeof valor === 'string') return valor;
  if (valor instanceof Error) return `${valor.name}: ${valor.message}`;
  if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor);
  try {
    return JSON.stringify(valor) ?? String(valor);
  } catch {
    return String(valor);
  }
}

/** Captura console.error y console.warn sin alterar la salida original. */
export function instalarCapturaConsola(): void {
  if (capturaConsolaInstalada || typeof console === 'undefined') return;
  capturaConsolaInstalada = true;
  const metodos = [
    ['warn', 'warning', 'ConsoleWarning', 'console_warn'],
    ['error', 'error', 'ConsoleError', 'console_error'],
  ] as const;
  for (const [metodo, severidad, tipo, codigoError] of metodos) {
    const original = console[metodo].bind(console);
    console[metodo] = (...argumentos: unknown[]) => {
      original(...argumentos);
      try {
        const texto = argumentos
          .map(describirArgumentoConsola)
          .filter((parte) => parte.trim().length > 0)
          .join(' ')
          .trim();
        if (!texto) return;
        const primerError = argumentos.find((valor): valor is Error => valor instanceof Error);
        reportarError({
          mensaje: texto,
          tipo,
          severidad,
          componente: 'ui',
          codigoError,
          ...(primerError?.stack ? { traza: primerError.stack } : {}),
          contexto: { metodo: `console.${metodo}` },
        });
      } catch {
        // La consola nunca debe romper la aplicación por culpa de la captura.
      }
    };
  }
}

let capturaInstalada = false;

/** Captura errores globales, promesas rechazadas y recursos que no cargan. */
export function instalarCapturaErrores(): void {
  if (capturaInstalada || typeof window === 'undefined') return;
  capturaInstalada = true;
  window.addEventListener(
    'error',
    (evento) => {
      if (esEventoDeRecurso(evento)) {
        const objetivo = evento.target;
        if (!TAGS_RECURSO[objetivo.tagName]) return;
        const origen = objetivo.getAttribute('src') ?? objetivo.getAttribute('href') ?? undefined;
        let rutaRecurso: string | undefined;
        try {
          if (origen) {
            const url = new URL(origen, window.location.href);
            if (RUTAS_RECURSO_IGNORADAS.some((prefijo) => url.pathname.startsWith(prefijo))) {
              return;
            }
            rutaRecurso = normalizarRuta(url.pathname);
          }
        } catch {
          rutaRecurso = undefined;
        }
        reportarError({
          mensaje: `No se pudo cargar ${objetivo.tagName.toLowerCase()}`,
          tipo: 'ResourceError',
          severidad: 'warning',
          componente: 'recursos',
          codigoError: 'resource_load_failed',
          ...(rutaRecurso ? { ruta: rutaRecurso } : {}),
          contexto: { recurso: objetivo.tagName.toLowerCase() },
        });
        return;
      }
      if (!(evento instanceof ErrorEvent)) return;
      const error = evento.error instanceof Error ? evento.error : undefined;
      reportarError({
        mensaje: error?.message || evento.message || 'Error de script',
        tipo: error?.name || 'Error',
        componente: 'ui',
        ...(error?.stack ? { traza: error.stack } : {}),
      });
    },
    true,
  );
  window.addEventListener('unhandledrejection', (evento) => {
    const motivo = evento.reason;
    if (motivo instanceof Error) {
      reportarError({
        mensaje: motivo.message || 'Promesa rechazada',
        tipo: motivo.name || 'UnhandledRejection',
        componente: 'ui',
        ...(motivo.stack ? { traza: motivo.stack } : {}),
      });
      return;
    }
    reportarError({
      mensaje: typeof motivo === 'string' ? motivo : 'Promesa rechazada sin detalle',
      tipo: 'UnhandledRejection',
      componente: 'ui',
    });
  });
}
