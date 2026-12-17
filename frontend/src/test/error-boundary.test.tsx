import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { DEMORA_RECARGA_VERSION_MS } from '../lib/versionUpdate';

const { recargarPaginaMock } = vi.hoisted(() => ({ recargarPaginaMock: vi.fn() }));
vi.mock('../lib/recargarPagina', () => ({ recargarPagina: recargarPaginaMock }));

function silenciarConsola() {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 201 })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    recargarPaginaMock.mockReset();
    window.sessionStorage.clear();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('ofrece reintentar y vuelve a montar el contenido cuando el fallo cesa', async () => {
    silenciarConsola();
    let fallar = true;
    function Contenido() {
      if (fallar) throw new Error('fallo de prueba');
      return <p>Contenido recuperado</p>;
    }

    render(
      <ErrorBoundary>
        <Contenido />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos mostrar esta sección');
    expect(screen.getByRole('alert')).not.toHaveTextContent('fallo de prueba');

    fallar = false;
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Contenido recuperado')).toBeInTheDocument();
  });

  it('muestra la actualización en curso y recarga automáticamente cuando falla la carga de un módulo', () => {
    silenciarConsola();
    vi.useFakeTimers();
    function ModuloAntiguo(): never {
      throw new TypeError('Failed to fetch dynamically imported module: /assets/antiguo.js');
    }

    render(
      <ErrorBoundary>
        <ModuloAntiguo />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Actualizando a la versión más reciente…');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Recargar la página' })).not.toBeInTheDocument();
    expect(recargarPaginaMock).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(DEMORA_RECARGA_VERSION_MS);
    });
    expect(recargarPaginaMock).toHaveBeenCalledOnce();
    expect(window.sessionStorage.getItem('optimus-recarga-version')).not.toBeNull();
  });

  it('ofrece recargar manualmente si la recarga automática ya falló hace poco', () => {
    silenciarConsola();
    window.sessionStorage.setItem('optimus-recarga-version', String(Date.now()));
    function ModuloAntiguo(): never {
      throw new TypeError('Failed to fetch dynamically imported module: /assets/antiguo.js');
    }

    render(
      <ErrorBoundary>
        <ModuloAntiguo />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Hay una versión nueva');
    expect(screen.getByRole('button', { name: 'Recargar la página' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(recargarPaginaMock).not.toHaveBeenCalled();
  });

  it('distingue la falta de conexión de un fallo inesperado', () => {
    silenciarConsola();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    function Contenido(): never {
      throw new Error('fallo de prueba');
    }

    render(
      <ErrorBoundary>
        <Contenido />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Sin conexión');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
