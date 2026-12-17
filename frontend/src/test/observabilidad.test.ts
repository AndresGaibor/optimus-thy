import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  crearReporteError,
  instalarCapturaConsola,
  instalarCapturaErrores,
  normalizarRuta,
  reportarError,
} from '../lib/observabilidad';
import { instalarObservacionFetch } from '../lib/observabilidadRed';

function espiarFetch() {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('observabilidad de errores del navegador', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('normaliza rutas sin query y con UUID reemplazados', () => {
    expect(normalizarRuta('/pacientes/11111111-1111-1111-1111-111111111111?tab=datos')).toBe(
      '/pacientes/:id',
    );
    expect(normalizarRuta('sin-barra')).toBeUndefined();
  });

  it('crea un reporte acotado y sin campos vacíos', () => {
    const reporte = crearReporteError({
      mensaje: '  fallo de prueba  ',
      tipo: 'TypeError',
      ruta: 'http://externo.test?x=1',
    });

    expect(reporte.mensaje).toBe('fallo de prueba');
    expect(reporte.tipo).toBe('TypeError');
    expect(reporte.ruta).toBeUndefined();
    expect('traza' in reporte).toBe(false);
    expect(reporte.severidad).toBe('error');
    expect(reporte.version_app).toBe('0.1.0');
  });

  it('conserva severidad, componente, códigos y contexto del reporte', () => {
    const reporte = crearReporteError({
      mensaje: 'La API respondió 500',
      tipo: 'internal_error',
      ruta: '/administrador/errores',
      metodo: 'get',
      severidad: 'warning',
      componente: 'api',
      codigoHttp: 500,
      codigoError: 'internal_error',
      contexto: { metodo: 'GET', ignorado: undefined },
    });

    expect(reporte.severidad).toBe('warning');
    expect(reporte.componente).toBe('api');
    expect(reporte.metodo).toBe('GET');
    expect(reporte.codigo_http).toBe(500);
    expect(reporte.codigo_error).toBe('internal_error');
    expect(reporte.contexto).toEqual({ metodo: 'GET' });
  });

  it('envía el error al backend con credenciales y deduplica repeticiones', async () => {
    const fetchMock = espiarFetch();
    reportarError({
      mensaje: 'Error único de prueba',
      tipo: 'Error',
      ruta: '/medico/casos/11111111-1111-1111-1111-111111111111',
    });
    reportarError({
      mensaje: 'Error único de prueba',
      tipo: 'Error',
      ruta: '/medico/casos/11111111-1111-1111-1111-111111111111',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const llamada = fetchMock.mock.calls[0];
    expect(String(llamada?.[0])).toContain('/observabilidad/errores');
    const opciones = llamada?.[1];
    expect(opciones?.method).toBe('POST');
    expect(opciones?.credentials).toBe('include');
    expect(opciones?.keepalive).toBe(true);
    const cuerpo = JSON.parse(String(opciones?.body)) as Record<string, unknown>;
    expect(cuerpo.mensaje).toBe('Error único de prueba');
    expect(cuerpo.ruta).toBe('/medico/casos/:id');
    expect(cuerpo.componente).toBeUndefined();
  });

  it('no propaga fallos del envío', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new Error('sin red')));
    expect(() =>
      reportarError({ mensaje: 'Error con red caída', tipo: 'Error', ruta: '/login' }),
    ).not.toThrow();
    await Promise.resolve();
  });

  it('captura errores globales y promesas rechazadas', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    instalarCapturaErrores();

    window.dispatchEvent(
      new ErrorEvent('error', {
        message: 'Error global de script',
        error: new TypeError('Error global de script'),
      }),
    );
    const rechazo = new Event('unhandledrejection');
    Object.defineProperty(rechazo, 'reason', { value: new Error('Promesa suelta') });
    window.dispatchEvent(rechazo);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const cuerpos = fetchMock.mock.calls.map((llamada) =>
      JSON.parse(String(llamada[1]?.body)),
    ) as Array<{ mensaje: string; tipo: string; componente?: string }>;
    expect(cuerpos.map((cuerpo) => cuerpo.mensaje)).toEqual([
      'Error global de script',
      'Promesa suelta',
    ]);
    expect(cuerpos.every((cuerpo) => cuerpo.componente === 'ui')).toBe(true);
  });

  it('captura fallos de red y respuestas HTTP de la API', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((recurso) => {
      const url = recurso instanceof Request ? recurso.url : String(recurso);
      if (url.includes('/observabilidad/errores')) {
        return Promise.resolve(new Response(null, { status: 201 }));
      }
      if (url.includes('/api/fallo')) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: { code: 'upstream_error' } }), {
            status: 502,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.includes('/api/prohibido')) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: { code: 'forbidden' } }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.reject(new TypeError('Failed to fetch'));
    });
    vi.stubGlobal('fetch', fetchMock);
    instalarObservacionFetch();

    const respuesta = await globalThis.fetch('/api/fallo');
    expect(respuesta.status).toBe(502);
    const prohibida = await globalThis.fetch('/api/prohibido');
    expect(prohibida.status).toBe(403);
    await expect(globalThis.fetch('/api/sin-red')).rejects.toThrow('Failed to fetch');

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(6));
    const reportes = fetchMock.mock.calls
      .filter(([recurso]) => String(recurso).includes('/observabilidad/errores'))
      .map(([, opciones]) => JSON.parse(String(opciones?.body))) as Array<Record<string, unknown>>;
    expect(reportes).toHaveLength(3);
    const porTipo = Object.fromEntries(reportes.map((reporte) => [reporte.tipo, reporte]));
    expect(porTipo.upstream_error).toMatchObject({
      severidad: 'error',
      componente: 'api',
      codigo_http: 502,
      codigo_error: 'upstream_error',
      ruta: '/api/fallo',
    });
    expect(porTipo.forbidden).toMatchObject({
      severidad: 'warning',
      componente: 'api',
      codigo_http: 403,
      codigo_error: 'forbidden',
      ruta: '/api/prohibido',
    });
    expect(porTipo.NetworkError).toMatchObject({
      severidad: 'error',
      componente: 'api',
      codigo_error: 'network_error',
    });
  });

  it('captura errores y advertencias de consola sin romper la salida original', async () => {
    const warnOriginal = console.warn;
    const errorOriginal = console.error;
    const fetchMock = espiarFetch();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      instalarCapturaConsola();
      console.warn('Advertencia única de consola', { pantalla: 'errores' });
      console.error(new Error('Fallo único de consola'));

      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      expect(warn).toHaveBeenCalledTimes(1);
      expect(error).toHaveBeenCalledTimes(1);
      const reportes = fetchMock.mock.calls.map(([, opciones]) =>
        JSON.parse(String(opciones?.body)),
      ) as Array<Record<string, unknown>>;
      expect(reportes[0]).toMatchObject({
        severidad: 'warning',
        componente: 'ui',
        codigo_error: 'console_warn',
        tipo: 'ConsoleWarning',
      });
      expect(reportes[1]).toMatchObject({
        severidad: 'error',
        componente: 'ui',
        codigo_error: 'console_error',
        tipo: 'ConsoleError',
      });
    } finally {
      console.warn = warnOriginal;
      console.error = errorOriginal;
    }
  });

  it('captura recursos que no cargan', async () => {
    const fetchMock = espiarFetch();
    instalarCapturaErrores();
    const imagen = document.createElement('img');
    imagen.src = '/assets/falta.png';
    document.body.append(imagen);
    imagen.dispatchEvent(new Event('error'));

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const cuerpo = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as Record<
      string,
      unknown
    >;
    expect(cuerpo.tipo).toBe('ResourceError');
    expect(cuerpo.componente).toBe('recursos');
    expect(cuerpo.ruta).toBe('/assets/falta.png');
  });

  it('ignora recursos externos de analítica que no cargan', async () => {
    const fetchMock = espiarFetch();
    instalarCapturaErrores();
    const script = document.createElement('script');
    script.src =
      'https://static.cloudflareinsights.com/beacon.min.js/vce701823e78c4301a35b7e07294d87301792088814092';
    document.body.append(script);
    script.dispatchEvent(new Event('error'));

    await Promise.resolve();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
