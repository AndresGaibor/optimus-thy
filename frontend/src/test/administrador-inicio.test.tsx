import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../AppRoutes';
import { obtenerTablero, type TableroAdministrador } from '../api/tablero';
import { SessionProvider } from '../session/SessionContext';

vi.mock('../api/tablero', () => ({ obtenerTablero: vi.fn() }));

const obtener = vi.mocked(obtenerTablero);
const tablero: TableroAdministrador = {
  total_eventos: 2,
  volumen: { pacientes: 3, casos: 2, imagenes: 4, inferencias: 1, usuarios: 5 },
  actividad: [{ accion: 'AUTH.SESSION_START', total: 2, ultima: '2026-11-25T10:00:00Z' }],
  actividad_modulo: [{ modulo: 'AUTH', total: 2 }],
  actividad_diaria: [{ fecha: '2026-11-25', total: 2 }],
  servicios: [
    { nombre: 'base_datos', estado: 'ok' },
    { nombre: 'servicio_ia', estado: 'degradado' },
    { nombre: 'almacenamiento', estado: 'ok' },
  ],
};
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
