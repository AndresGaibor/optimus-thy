import { normalizarRuta, reportarError } from './observabilidad';

function urlDeEntrada(entrada: RequestInfo | URL): string | undefined {
  if (typeof entrada === 'string') return entrada;
  if (entrada instanceof URL) return entrada.toString();
  if (typeof Request !== 'undefined' && entrada instanceof Request) return entrada.url;
  return undefined;
}

function rutaDeUrl(url: string | undefined): {
  ruta: string | undefined;
  esObservabilidad: boolean;
} {
  if (!url) return { ruta: undefined, esObservabilidad: false };
  try {
    const resuelta = new URL(url, typeof window !== 'undefined' ? window.location.href : '/');
    return {
      ruta: normalizarRuta(resuelta.pathname),
      esObservabilidad: resuelta.pathname.endsWith('/observabilidad/errores'),
    };
  } catch {
    return { ruta: undefined, esObservabilidad: false };
  }
}

async function codigoErrorDeRespuesta(respuesta: Response): Promise<string | undefined> {
  try {
    const contentType = respuesta.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) return undefined;
    const cuerpo: unknown = await respuesta.clone().json();
    if (!cuerpo || typeof cuerpo !== 'object' || !('error' in cuerpo)) return undefined;
    const error = cuerpo.error;
    if (!error || typeof error !== 'object' || !('code' in error)) return undefined;
    return typeof error.code === 'string' ? error.code.slice(0, 128) : undefined;
  } catch {
    return undefined;
  }
}

async function observarRespuesta(
  respuesta: Response,
  metodo: string,
  ruta: string | undefined,
): Promise<void> {
  if (respuesta.ok || respuesta.status === 401 || respuesta.status === 403) return;
  const codigoError = await codigoErrorDeRespuesta(respuesta);
  reportarError({
    mensaje: `${metodo} ${ruta ?? '/api'} respondió ${respuesta.status}`,
    tipo: codigoError ?? `HTTP${respuesta.status}`,
    ...(ruta ? { ruta } : {}),
    metodo,
    severidad: respuesta.status >= 500 ? 'error' : 'warning',
    componente: 'api',
    codigoHttp: respuesta.status,
    codigoError: codigoError ?? 'http_error',
    contexto: { metodo, codigo_http: respuesta.status },
  });
}

let fetchObservado: typeof fetch | null = null;

/** Envuelve `fetch` para reportar fallos de red y respuestas HTTP no exitosas. */
export function instalarObservacionFetch(): void {
  if (typeof globalThis.fetch !== 'function' || globalThis.fetch === fetchObservado) return;
  const fetchOriginal = globalThis.fetch.bind(globalThis);
  const envuelto: typeof fetch = async (entrada, init) => {
    const url = urlDeEntrada(entrada);
    const metodo = (
      init?.method ??
      (typeof Request !== 'undefined' && entrada instanceof Request ? entrada.method : 'GET')
    ).toUpperCase();
    const { ruta, esObservabilidad } = rutaDeUrl(url);
    if (esObservabilidad && metodo === 'POST') {
      return fetchOriginal(entrada, init);
    }
    try {
      const respuesta = await fetchOriginal(entrada, init);
      if (!esObservabilidad) void observarRespuesta(respuesta.clone(), metodo, ruta);
      return respuesta;
    } catch (error) {
      const cancelado =
        error instanceof DOMException
          ? error.name === 'AbortError'
          : error instanceof Error && error.name === 'AbortError';
      if (!cancelado && !esObservabilidad && typeof window !== 'undefined') {
        reportarError({
          mensaje:
            error instanceof Error && error.message
              ? `Fallo de red: ${error.message}`
              : 'No se pudo conectar con el servidor',
          tipo: 'NetworkError',
          ...(ruta ? { ruta } : {}),
          metodo,
          severidad: 'error',
          componente: 'api',
          codigoError: 'network_error',
          ...(error instanceof Error && error.stack ? { traza: error.stack } : {}),
          contexto: { metodo },
        });
      }
      throw error;
    }
  };
  fetchObservado = envuelto;
  globalThis.fetch = envuelto;
}
