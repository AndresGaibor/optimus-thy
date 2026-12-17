import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../pages/LoginPage';
import { CambioPasswordObligatorioPage } from '../pages/CambioPasswordObligatorioPage';
import { RoleRoute, SesionRoute } from '../session/RoleRoute';
import { SessionProvider } from '../session/SessionContext';

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const SESION_OBLIGATORIA = {
  usuario: { id: '1', correo: 'ana@hospital.test', nombre: 'Ana' },
  roles: ['doctor'],
  rol_activo: 'doctor',
  permisos: [],
  debe_cambiar_password: true,
};

function montarRutas(rutaInicial: string) {
  return render(
    <MemoryRouter initialEntries={[rutaInicial]}>
      <SessionProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/cambiar-password"
            element={
              <SesionRoute>
                <CambioPasswordObligatorioPage />
              </SesionRoute>
            }
          />
          <Route
            path="/medico"
            element={
              <RoleRoute role="medico">
                <h1>Inicio médico</h1>
              </RoleRoute>
            }
          />
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('cambio de contraseña obligatorio', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('redirige al cambio obligatorio antes de cargar el área y luego permite entrar', async () => {
    const user = userEvent.setup();
    let passwordCambiada = false;
    const fetchMock = vi.fn((entrada: RequestInfo | URL, init?: RequestInit) => {
      const url = entrada instanceof Request ? entrada.url : String(entrada);
      const metodo = entrada instanceof Request ? entrada.method : init?.method;
      if (url.includes('/auth/me')) {
        return Promise.resolve(
          json({
            ...SESION_OBLIGATORIA,
            debe_cambiar_password: !passwordCambiada,
          }),
        );
      }
      if (url.includes('/auth/password') && metodo === 'PUT') {
        passwordCambiada = true;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(json({ error: { code: 'not_found' } }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);

    montarRutas('/medico');

    expect(
      await screen.findByRole('heading', { name: /cambia tu contraseña/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Inicio médico' })).not.toBeInTheDocument();

    const botonesMostrar = screen.getAllByRole('button', { name: 'Mostrar contraseña' });
    expect(botonesMostrar).toHaveLength(3);
    const actual = screen.getByLabelText(/^contraseña actual/i);
    await user.type(actual, 'ClaveActual-2026');
    expect(actual).toHaveAttribute('type', 'password');
    await user.click(botonesMostrar[0] as HTMLElement);
    expect(actual).toHaveAttribute('type', 'text');

    await user.type(screen.getByLabelText(/^contraseña nueva/i), 'ClaveNueva-2026!');
    await user.type(screen.getByLabelText(/^repetir contraseña nueva/i), 'ClaveNueva-2026!');
    await user.click(screen.getByRole('button', { name: /guardar contraseña/i }));

    expect(await screen.findByRole('heading', { name: 'Inicio médico' })).toBeInTheDocument();
    await waitFor(() => {
      const llamada = fetchMock.mock.calls.find(([entrada, init]) => {
        const url = entrada instanceof Request ? entrada.url : String(entrada);
        const metodo = entrada instanceof Request ? entrada.method : init?.method;
        return url.includes('/auth/password') && metodo === 'PUT';
      });
      expect(llamada).toBeDefined();
    });
  });

  it('tras el login con contraseña temporal lleva al cambio obligatorio', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((entrada: RequestInfo | URL, init?: RequestInit) => {
      const url = entrada instanceof Request ? entrada.url : String(entrada);
      const metodo = entrada instanceof Request ? entrada.method : init?.method;
      if (url.includes('/auth/me')) {
        return Promise.resolve(json({ error: { code: 'unauthorized' } }, 401));
      }
      if (url.includes('/auth/login') && metodo === 'POST') {
        return Promise.resolve(json(SESION_OBLIGATORIA));
      }
      return Promise.resolve(json({ error: { code: 'not_found' } }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);

    montarRutas('/login');
    await screen.findByRole('heading', { name: 'Iniciar sesión' });
    await user.type(screen.getByLabelText(/correo electrónico/i), 'ana@hospital.test');
    await user.type(screen.getByLabelText(/^contraseña\b/i), 'Temporal-2026!');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(
      await screen.findByRole('heading', { name: /cambia tu contraseña/i }),
    ).toBeInTheDocument();
  });
});
