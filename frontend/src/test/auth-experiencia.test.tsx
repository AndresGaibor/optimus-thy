import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/LoginPage';
import { SessionProvider } from '../session/SessionContext';

function json(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <SessionProvider>
        <LoginPage />
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('experiencia de inicio de sesión', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('alterna la visibilidad sin perder el valor ni la selección', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(json({ error: { code: 'unauthorized' } }, 401))),
    );
    const usuario = userEvent.setup();
    montar();

    const contrasena = screen.getByLabelText(/^contraseña\b/i);
    await usuario.type(contrasena, 'ClaveSegura-2026');
    expect(contrasena).toHaveAttribute('type', 'password');
    expect(contrasena).toHaveAttribute('autocomplete', 'current-password');

    await usuario.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(contrasena).toHaveAttribute('type', 'text');
    expect(contrasena).toHaveValue('ClaveSegura-2026');

    await usuario.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(contrasena).toHaveAttribute('type', 'password');
  });

  it('impide dos envíos simultáneos del formulario', async () => {
    const pendientes: Array<(respuesta: Response) => void> = [];
    const fetchMock = vi.fn((entrada: RequestInfo | URL) => {
      const url = entrada instanceof Request ? entrada.url : String(entrada);
      if (url.includes('/auth/me')) {
        return Promise.resolve(json({ error: { code: 'unauthorized' } }, 401));
      }
      if (url.includes('/auth/login')) {
        return new Promise<Response>((resolverLogin) => {
          pendientes.push(resolverLogin);
        });
      }
      return Promise.resolve(json({}, 404));
    });
    vi.stubGlobal('fetch', fetchMock);
    const usuario = userEvent.setup();
    montar();

    await usuario.type(screen.getByLabelText(/correo electrónico/i), 'ana@hospital.test');
    await usuario.type(screen.getByLabelText(/^contraseña\b/i), 'ClaveSegura-2026');

    const enviar = screen.getByRole('button', { name: 'Iniciar sesión' });
    fireEvent.click(enviar);
    fireEvent.click(enviar);

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([entrada]) => {
          const url = entrada instanceof Request ? entrada.url : String(entrada);
          return url.includes('/auth/login');
        }),
      ).toHaveLength(1),
    );
    pendientes[0]?.(json({ error: { code: 'invalid_credentials' } }, 401));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
