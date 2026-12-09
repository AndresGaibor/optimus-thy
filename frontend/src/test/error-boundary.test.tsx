import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../components/ErrorBoundary';

function silenciarConsola() {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
}

describe('ErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks();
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

  it('explica que hay una versión nueva cuando falla la carga de un módulo', () => {
    silenciarConsola();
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
