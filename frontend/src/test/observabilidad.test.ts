import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  crearReporteError,
  instalarCapturaErrores,
  normalizarRuta,
  reportarError,
} from '../lib/observabilidad';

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
  });

  it('no propaga fallos del envío', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new Error('sin red')));
    expect(() =>
      reportarError({ mensaje: 'Error con red caída', tipo: 'Error', ruta: '/login' }),
    ).not.toThrow();
    await Promise.resolve();
  });

  it('captura errores globales y promesas rechazadas', async () => {
    const fetchMock = espiarFetch();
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
    ) as Array<{ mensaje: string; tipo: string }>;
    expect(cuerpos.map((cuerpo) => cuerpo.mensaje)).toEqual([
      'Error global de script',
      'Promesa suelta',
    ]);
  });
});
