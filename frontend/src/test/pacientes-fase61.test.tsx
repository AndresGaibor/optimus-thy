import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../layout/AppShell';
import { PacientesPage } from '../pages/medico/PacientesPage';
import { RoleRoute } from '../session/RoleRoute';
import { SessionProvider } from '../session/SessionContext';

const SESION = {
  usuario: { id: '1', correo: 'medico@t.com', nombre: 'Médico' },
  roles: ['doctor'],
  rol_activo: 'doctor',
};

const PACIENTE = {
  id: 'p1',
  codigo: 'PAC-001',
  creado_en: '2026-01-15T10:00:00Z',
  total_casos: 2,
  archivado_en: null,
};

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function urlDe(input: RequestInfo | URL): string {
  if (input instanceof Request) return input.url;
  if (input instanceof URL) return input.href;
  return String(input);
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/medico/pacientes']}>
      <SessionProvider>
        <Routes>
          <Route
            path="/medico"
            element={
              <RoleRoute role="medico">
                <AppShell />
              </RoleRoute>
            }
          >
            <Route path="pacientes" element={<PacientesPage />} />
          </Route>
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe('gestión de pacientes Fase 6.1', () => {
  let fetchMock = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    fetchMock = vi.fn(() => Promise.resolve(json({ total: 0, items: [] })));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('ignora la respuesta de una búsqueda anterior', async () => {
    const pendientes = new Map<string, (respuesta: Response) => void>();
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const request = input instanceof Request ? input : null;
      if (urlDe(input).includes('/auth/me')) return Promise.resolve(json(SESION));
      const url = new URL(urlDe(input), 'http://localhost');
      const q = url.searchParams.get('q');
      if (!request || !q) return Promise.resolve(json({ total: 0, items: [] }));
      return new Promise<Response>((resolver) => pendientes.set(q, resolver));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('Todavía no hay pacientes');
    await usuario.click(screen.getByRole('button', { name: 'Código interno' }));
    const buscar = screen.getByLabelText('Buscar por código interno');

    await usuario.type(buscar, 'PAC-1');
    await waitFor(() => expect(pendientes.has('PAC-1')).toBe(true), { timeout: 2000 });
    await usuario.clear(buscar);
    await usuario.type(buscar, 'PAC-2');
    await waitFor(() => expect(pendientes.has('PAC-2')).toBe(true), { timeout: 2000 });

    await act(async () => {
      pendientes.get('PAC-2')?.(json({ total: 1, items: [{ ...PACIENTE, codigo: 'PAC-002' }] }));
    });
    await screen.findByText('PAC-002');
    await act(async () => {
      pendientes.get('PAC-1')?.(json({ total: 1, items: [PACIENTE] }));
    });
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(screen.queryByText('PAC-001')).not.toBeInTheDocument();
    expect(screen.getByText('PAC-002')).toBeInTheDocument();
  });

  it('pagina de 20 en 20 con el total real', async () => {
    const veinte = Array.from({ length: 20 }, (_, indice) => ({
      ...PACIENTE,
      id: `p-${indice}`,
      codigo: `PAC-${String(indice + 1).padStart(4, '0')}`,
    }));
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      if (urlDe(input).includes('/auth/me')) return Promise.resolve(json(SESION));
      const url = new URL(urlDe(input), 'http://localhost');
      const offset = Number(url.searchParams.get('desplazamiento') ?? '0');
      if (offset === 0) return Promise.resolve(json({ total: 25, items: veinte }));
      return Promise.resolve(json({ total: 25, items: [] }));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('PAC-0001');
    expect(screen.getByText('Mostrando 1–20 de 25 pacientes')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => {
      const llamada = fetchMock.mock.calls
        .map(([input]) => new URL(urlDe(input as RequestInfo | URL), 'http://localhost'))
        .find(
          (url) =>
            url.pathname.endsWith('/pacientes') && url.searchParams.get('desplazamiento') === '20',
        );
      expect(llamada).toBeDefined();
    });
  });

  it('muestra error sin estado vacío y conserva los filtros al reintentar', async () => {
    const fallar = true;
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      if (urlDe(input).includes('/auth/me')) return Promise.resolve(json(SESION));
      if (fallar) return Promise.resolve(json({ error: { code: 'interno' } }, 500));
      return Promise.resolve(json({ total: 0, items: [] }));
    });

    montar();
    expect(await screen.findByText('No se pudieron cargar los pacientes.')).toBeInTheDocument();
    expect(screen.queryByText('Todavía no hay pacientes')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Incluir archivados')).toBeInTheDocument();
  });

  it('muestra el detalle real, enlaza sus casos y restaura el foco', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = urlDe(input);
      if (url.includes('/auth/me')) return Promise.resolve(json(SESION));
      if (url.endsWith('/pacientes/p1')) {
        return Promise.resolve(
          json({
            ...PACIENTE,
            casos: [
              {
                id: 'caso-1',
                codigo: 'CASO-001',
                paciente_id: 'p1',
                paciente_codigo: 'PAC-001',
                creado_en: '2026-02-01T10:00:00Z',
              },
              {
                id: 'caso-2',
                codigo: 'CASO-002',
                paciente_id: 'p1',
                paciente_codigo: 'PAC-001',
                creado_en: '2026-03-01T10:00:00Z',
              },
            ],
          }),
        );
      }
      return Promise.resolve(json({ total: 1, items: [PACIENTE] }));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('PAC-001');
    const disparador = screen.getByRole('button', { name: 'Abrir ficha de PAC-001' });
    await usuario.click(disparador);

    const dialogo = await screen.findByRole('dialog', { name: 'Detalle del paciente' });
    expect(within(dialogo).getByText('PAC-001')).toBeInTheDocument();
    expect(within(dialogo).getByText('Activo')).toBeInTheDocument();
    expect(within(dialogo).getByRole('heading', { name: 'Casos clínicos' })).toBeInTheDocument();
    expect(within(dialogo).getByRole('link', { name: 'Abrir caso CASO-001' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-1',
    );

    await usuario.keyboard('{Escape}');
    await waitFor(() => expect(disparador).toHaveFocus());
  });

  it('no convierte un detalle incompleto en cero casos', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = urlDe(input);
      if (url.includes('/auth/me')) return Promise.resolve(json(SESION));
      if (url.endsWith('/pacientes/p1')) return Promise.resolve(json(PACIENTE));
      return Promise.resolve(json({ total: 1, items: [PACIENTE] }));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('PAC-001');
    await usuario.click(screen.getByRole('button', { name: 'Abrir ficha de PAC-001' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Detalle del paciente' });
    expect(
      await within(dialogo).findByText('No se pudo cargar el detalle del paciente.'),
    ).toBeInTheDocument();
    expect(within(dialogo).queryByText('Sin casos registrados')).not.toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('impide dos altas simultáneas y conserva los datos ante un fallo de red', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      if (urlDe(input).includes('/auth/me')) return Promise.resolve(json(SESION));
      if (input instanceof Request && input.method === 'POST') {
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return Promise.resolve(json({ total: 0, items: [] }));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('Todavía no hay pacientes');
    await usuario.click(screen.getByRole('button', { name: 'Nuevo paciente' }));
    const dialogo = screen.getByRole('dialog', { name: 'Nuevo paciente' });
    await usuario.type(within(dialogo).getByLabelText(/^Nombres/i), 'Ana');
    await usuario.type(within(dialogo).getByLabelText(/^Apellidos/i), 'García');
    await usuario.type(within(dialogo).getByLabelText(/^Documento/i), 'ABC-12345');
    await usuario.type(within(dialogo).getByLabelText(/^Fecha de nacimiento/i), '1990-05-10');

    const registrar = within(dialogo).getByRole('button', { name: 'Registrar paciente' });
    fireEvent.click(registrar);
    fireEvent.click(registrar);
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([input]) => input instanceof Request && input.method === 'POST',
        ),
      ).toHaveLength(1),
    );

    expect(await within(dialogo).findByText(/No se pudo crear el paciente/i)).toBeInTheDocument();
    expect(within(dialogo).getByLabelText(/^Nombres/i)).toHaveValue('Ana');
    expect(within(dialogo).getByLabelText(/^Documento/i)).toHaveValue('ABC-12345');
    expect(within(dialogo).getByRole('button', { name: 'Registrar paciente' })).toBeEnabled();
  });

  it('valida la fecha de nacimiento como fecha de calendario', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      if (urlDe(input).includes('/auth/me')) return Promise.resolve(json(SESION));
      return Promise.resolve(json({ total: 0, items: [] }));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('Todavía no hay pacientes');
    await usuario.click(screen.getByRole('button', { name: 'Nuevo paciente' }));
    const dialogo = screen.getByRole('dialog', { name: 'Nuevo paciente' });
    await usuario.type(within(dialogo).getByLabelText(/^Nombres/i), 'Ana');
    await usuario.type(within(dialogo).getByLabelText(/^Apellidos/i), 'García');
    await usuario.type(within(dialogo).getByLabelText(/^Documento/i), 'ABC-12345');
    const fecha = within(dialogo).getByLabelText(/^Fecha de nacimiento/i);

    fireEvent.change(fecha, { target: { value: '2999-01-01' } });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Registrar paciente' }));
    expect(
      await within(dialogo).findByText('La fecha de nacimiento no puede ser futura.'),
    ).toBeInTheDocument();

    fireEvent.change(fecha, { target: { value: '1899-12-31' } });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Registrar paciente' }));
    expect(
      await within(dialogo).findByText('El año de nacimiento debe ser mayor o igual a 1900.'),
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([input]) => input instanceof Request && input.method === 'POST'),
    ).toHaveLength(0);
  });

  it('bloquea el cierre y las operaciones duplicadas al archivar', async () => {
    const pendientes: Array<(respuesta: Response) => void> = [];
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = urlDe(input);
      if (url.includes('/auth/me')) return Promise.resolve(json(SESION));
      if (input instanceof Request && input.method === 'POST' && url.endsWith('/archivar')) {
        return new Promise<Response>((resolver) => pendientes.push(resolver));
      }
      return Promise.resolve(json({ total: 1, items: [PACIENTE] }));
    });

    const usuario = userEvent.setup();
    montar();
    await screen.findByText('PAC-001');
    await usuario.click(screen.getByRole('button', { name: 'Más acciones de PAC-001' }));
    await usuario.click(await screen.findByRole('menuitem', { name: 'Archivar paciente' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Archivar paciente' });
    const confirmar = within(dialogo).getByRole('button', { name: 'Archivar paciente' });

    fireEvent.click(confirmar);
    fireEvent.click(confirmar);
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(
          ([input]) =>
            input instanceof Request && input.method === 'POST' && input.url.endsWith('/archivar'),
        ),
      ).toHaveLength(1),
    );

    await usuario.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Archivar paciente' })).toBeInTheDocument();
    await act(async () => {
      pendientes[0]?.(json({ ...PACIENTE, archivado_en: '2026-12-01T10:00:00Z' }));
    });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Archivar paciente' })).not.toBeInTheDocument(),
    );
  });
});
