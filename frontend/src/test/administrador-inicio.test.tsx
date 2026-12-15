import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../AppRoutes';
import { obtenerActividad, obtenerTablero } from '../api/tablero';
import { respuestaGlobal } from '../mocks/tablero';
import { SessionProvider } from '../session/SessionContext';

vi.mock('../api/tablero', () => ({ obtenerTablero: vi.fn(), obtenerActividad: vi.fn() }));

const obtener = vi.mocked(obtenerTablero);
const tablero = respuestaGlobal(7, 'ok');
const sesionAdmin = {
  usuario: { id: '2', correo: 'admin@ejemplo.test', nombre: 'Admin Test' },
  roles: ['admin'],
  rol_activo: 'admin',
  segundos_para_expirar: 900,
};

function RutaActual() {
  return <output data-testid="ruta">{useLocation().pathname}</output>;
}

beforeEach(() => {
  vi.clearAllMocks();
  obtener.mockResolvedValue(tablero);
  vi.mocked(obtenerActividad).mockResolvedValue(tablero);
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => sesionAdmin,
  }) as unknown as typeof fetch;
});

describe('entrada del área administrativa', () => {
  it('redirige /administrador al tablero', async () => {
    render(
      <MemoryRouter initialEntries={['/administrador']}>
        <SessionProvider>
          <RutaActual />
          <AppRoutes />
        </SessionProvider>
      </MemoryRouter>,
    );

    await waitFor(
      () => expect(screen.getByRole('heading', { name: 'Tablero', level: 1 })).toBeInTheDocument(),
      { timeout: 5000 },
    );
    expect(screen.getByTestId('ruta')).toHaveTextContent('/administrador/tablero');
  });
});
