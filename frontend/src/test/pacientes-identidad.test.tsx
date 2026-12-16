import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { PacientesPage } from '../pages/medico/PacientesPage';
import { SelectorPaciente } from '../pages/medico/inferencia/SelectorPaciente';
import { SessionProvider, useSession } from '../session/SessionContext';

const PACIENTE_LISTA = {
  id: 'p1',
  codigo: 'PAC-0001',
  creado_en: '2026-01-15T10:00:00Z',
  total_casos: 1,
  archivado_en: null,
};

const RESULTADO_ANDRE = {
  id: 'pac-0101',
  codigo: 'PAC-0101',
  nombres: 'Andrés',
  apellidos: 'Prueba',
  documento_enmascarado: '***2345',
  total_casos: 2,
  archivado_en: null,
};

const RESULTADO_ANDRES = {
  ...RESULTADO_ANDRE,
  id: 'pac-0102',
  codigo: 'PAC-0102',
  documento_enmascarado: '***7890',
};

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function urlDe(input: RequestInfo | URL): URL {
  return new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
}

function montarPacientes() {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={['/medico/pacientes']}>
        <PacientesPage />
      </MemoryRouter>
    </SessionProvider>,
  );
}

function RouteTarget() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
}

function montarSelector() {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={['/medico/inferencia']}>
        <Routes>
          <Route path="/medico/inferencia" element={<SelectorPaciente />} />
          <Route path="/medico/pacientes/:id/inferencia" element={<RouteTarget />} />
        </Routes>
      </MemoryRouter>
    </SessionProvider>,
  );
}

const SESION_MEDICO = {
  usuario: { id: 'u-medico', correo: 'medico@ejemplo.test', nombre: 'Médico Sintético' },
  roles: ['doctor', 'researcher'],
  rol_activo: 'doctor',
  permisos: ['paciente.leer'],
  segundos_para_expirar: 3600,
};

function ControlSesion() {
  const sesion = useSession();
  return (
    <div>
      <button type="button" onClick={() => void sesion.cambiarRolActivo('investigador')}>
        Cambiar a investigador
      </button>
      <button type="button" onClick={() => void sesion.logout()}>
        Cerrar sesión
      </button>
    </div>
  );
}

function montarPacientesConSesion() {
  return render(
    <SessionProvider>
      <MemoryRouter initialEntries={['/medico/pacientes']}>
        <PacientesPage />
        <ControlSesion />
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('búsqueda clínica de pacientes', () => {
  let fetchMock: Mock = vi.fn();

  function configurarFetch(
    opciones: {
      buscar?: (cuerpo: Record<string, unknown>) => Response | Promise<Response>;
      identidad?: (id: string) => Response | Promise<Response>;
    } = {},
  ) {
    fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const request = input instanceof Request ? input : null;
      const url = urlDe(input);
      if (url.pathname.endsWith('/api/auth/me')) return json(SESION_MEDICO);
      if (url.pathname.endsWith('/pacientes/buscar-identidad')) {
        const cuerpo = (await request?.clone().json()) as Record<string, unknown>;
        if (opciones.buscar) return opciones.buscar(cuerpo);
        return json({
          total: 2,
          incompleta: false,
          items: [RESULTADO_ANDRE, RESULTADO_ANDRES],
        });
      }
      if (/\/pacientes\/[^/]+\/identidad$/.test(url.pathname)) {
        const id = url.pathname.split('/').filter(Boolean).at(-2) ?? '';
        if (opciones.identidad) return opciones.identidad(id);
        return json({
          nombres: 'Andrés',
          apellidos: 'Prueba',
          documento: 'AB-12345',
          fecha_nacimiento: '1979-11-02',
        });
      }
      if (/\/pacientes\/[^/]+$/.test(url.pathname) && !url.pathname.endsWith('/pacientes')) {
        return json({ ...PACIENTE_LISTA, id: 'pac-0101', codigo: 'PAC-0101', casos: [] });
      }
      return json({ total: 1, items: [PACIENTE_LISTA] });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    configurarFetch();
  });

  function llamadasBusqueda() {
    return fetchMock.mock.calls.filter(([entrada]) =>
      urlDe(entrada as RequestInfo | URL).pathname.endsWith('/pacientes/buscar-identidad'),
    );
  }

  it('no busca al teclear, envía por Enter sin PII en URL y muestra homónimos enmascarados', async () => {
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    const consulta = screen.getByLabelText('Buscar por nombre y apellidos');
    await usuario.type(consulta, 'Andrés Prueba');
    expect(llamadasBusqueda()).toHaveLength(0);

    await usuario.type(consulta, '{Enter}');
    await screen.findByText('***2345');
    await screen.findByText('***7890');
    expect(screen.getByText('Selecciona el paciente correcto')).toBeInTheDocument();
    expect(screen.queryByText('AB-12345')).not.toBeInTheDocument();
    const llamadas = llamadasBusqueda();
    expect(llamadas).toHaveLength(1);
    const [entrada] = llamadas[0] as [RequestInfo | URL];
    const url = urlDe(entrada);
    expect(url.search).toBe('');
    const request = entrada instanceof Request ? entrada : null;
    const cuerpo = await request?.clone().json();
    expect(cuerpo).toMatchObject({
      tipo: 'nombre',
      consulta: 'Andrés Prueba',
      incluir_archivados: false,
    });
  });

  it('valida consultas cortas sin llamar a la API, muestra vacío y limpia resultados', async () => {
    configurarFetch({
      buscar: () => json({ total: 0, incompleta: false, items: [] }),
    });
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    const consulta = screen.getByLabelText('Buscar por nombre y apellidos');
    await usuario.type(consulta, 'al');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(
      screen.getByText('Incluye al menos un nombre o apellido con 3 letras o números.'),
    ).toBeInTheDocument();
    expect(llamadasBusqueda()).toHaveLength(0);

    await usuario.clear(consulta);
    await usuario.type(consulta, 'a e i');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(
      screen.getByText('Incluye al menos un nombre o apellido con 3 letras o números.'),
    ).toBeInTheDocument();
    expect(llamadasBusqueda()).toHaveLength(0);

    await usuario.clear(consulta);
    await usuario.type(consulta, 'de la');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(
      screen.getByText('Incluye al menos un nombre o apellido con 3 letras o números.'),
    ).toBeInTheDocument();
    expect(llamadasBusqueda()).toHaveLength(0);

    await usuario.click(screen.getByRole('button', { name: 'Documento' }));
    const documento = screen.getByLabelText('Buscar por documento');
    await usuario.type(documento, '12');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(
      screen.getByText(
        'Escribe el documento completo: entre 5 y 20 caracteres alfanuméricos, espacios, puntos o guiones.',
      ),
    ).toBeInTheDocument();
    expect(llamadasBusqueda()).toHaveLength(0);

    await usuario.clear(documento);
    await usuario.type(documento, '0601234567{Enter}');
    await screen.findByText(
      'No encontramos pacientes con esos datos. Comprueba la búsqueda o incluye archivados',
    );
    expect(llamadasBusqueda()).toHaveLength(1);

    await usuario.click(screen.getByRole('button', { name: 'Limpiar' }));
    expect(await screen.findByText('PAC-0001')).toBeInTheDocument();
    expect(
      screen.queryByText(
        'No encontramos pacientes con esos datos. Comprueba la búsqueda o incluye archivados',
      ),
    ).not.toBeInTheDocument();
  });

  it('permite partículas y nombres cortos cuando hay un término significativo', async () => {
    configurarFetch({ buscar: () => json({ total: 0, incompleta: false, items: [] }) });
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    const consulta = screen.getByLabelText('Buscar por nombre y apellidos');
    await usuario.type(consulta, 'Ana de la Cruz');
    await usuario.type(consulta, '{Enter}');
    await waitFor(() => expect(llamadasBusqueda()).toHaveLength(1));
    const [entradaParticulas] = llamadasBusqueda()[0] as [RequestInfo | URL];
    const cuerpoParticulas =
      entradaParticulas instanceof Request ? await entradaParticulas.clone().json() : null;
    expect(cuerpoParticulas).toMatchObject({ tipo: 'nombre', consulta: 'Ana de la Cruz' });
    expect(urlDe(entradaParticulas).search).toBe('');

    await usuario.clear(consulta);
    await usuario.type(consulta, 'Li Wei');
    await usuario.type(consulta, '{Enter}');
    await waitFor(() => expect(llamadasBusqueda()).toHaveLength(2));
    const [entradaCorta] = llamadasBusqueda()[1] as [RequestInfo | URL];
    const cuerpoCorto = entradaCorta instanceof Request ? await entradaCorta.clone().json() : null;
    expect(cuerpoCorto).toMatchObject({ tipo: 'nombre', consulta: 'Li Wei' });
  });

  it('distingue permiso denegado y error recuperable', async () => {
    configurarFetch({
      buscar: (cuerpo) => {
        if (cuerpo.consulta === 'Sin Permiso') {
          return json({ error: { code: 'forbidden', message: 'No permitido' } }, 403);
        }
        return json({ error: { code: 'internal_error', message: 'Error' } }, 500);
      },
    });
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    const consulta = screen.getByLabelText('Buscar por nombre y apellidos');
    await usuario.type(consulta, 'Sin Permiso{Enter}');
    expect(
      await screen.findByText('No tienes permiso para buscar datos de identificación'),
    ).toBeInTheDocument();

    await usuario.clear(consulta);
    await usuario.type(consulta, 'Error Interno{Enter}');
    expect(await screen.findByText('No se pudo completar la búsqueda.')).toBeInTheDocument();
    expect(llamadasBusqueda()).toHaveLength(2);
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(llamadasBusqueda()).toHaveLength(3));
  });

  it('cambiar de modo o limpiar descarta resultados identificados anteriores', async () => {
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    await usuario.type(screen.getByLabelText('Buscar por nombre y apellidos'), 'Andrés Prueba');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByText('***2345');

    await usuario.click(screen.getByRole('button', { name: 'Documento' }));
    expect(screen.queryByText('***2345')).not.toBeInTheDocument();
    expect(screen.getByText('PAC-0001')).toBeInTheDocument();
    expect(screen.queryByLabelText('Buscar por nombre y apellidos')).not.toBeInTheDocument();
  });

  it('descarta respuestas fuera de orden al cambiar la consulta', async () => {
    const pendientes: Array<(respuesta: Response) => void> = [];
    configurarFetch({
      buscar: () =>
        new Promise<Response>((resolve) => {
          pendientes.push(resolve);
        }),
    });
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    const consulta = screen.getByLabelText('Buscar por nombre y apellidos');
    await usuario.type(consulta, 'Andrés');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(llamadasBusqueda()).toHaveLength(1));

    await usuario.clear(consulta);
    await usuario.type(consulta, 'Andrés Prueba');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(llamadasBusqueda()).toHaveLength(2));
    const primera = pendientes[0];
    const segunda = pendientes[1];
    if (!primera || !segunda) throw new Error('Faltan respuestas pendientes de la búsqueda');

    await act(async () => {
      segunda(json({ total: 1, incompleta: false, items: [RESULTADO_ANDRES] }));
      await Promise.resolve();
    });
    expect(await screen.findByText('***7890')).toBeInTheDocument();

    await act(async () => {
      primera(json({ total: 1, incompleta: false, items: [RESULTADO_ANDRE] }));
      await Promise.resolve();
    });
    expect(screen.getByText('***7890')).toBeInTheDocument();
    expect(screen.queryByText('***2345')).not.toBeInTheDocument();
  });

  it('cambiar de rol o cerrar sesión limpia los resultados identificados', async () => {
    configurarFetch();
    const fetchBase = globalThis.fetch.bind(globalThis);
    let sesion = { ...SESION_MEDICO };
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = urlDe(input);
      if (url.pathname.endsWith('/api/auth/me')) return json(sesion);
      if (url.pathname.endsWith('/api/auth/rol-activo')) {
        sesion = { ...sesion, rol_activo: 'researcher', permisos: [] };
        return json(sesion);
      }
      if (url.pathname.endsWith('/api/auth/logout')) return new Response(null, { status: 204 });
      return fetchBase(input, init);
    }) as unknown as typeof fetch;
    const usuario = userEvent.setup();
    montarPacientesConSesion();
    await screen.findByText('PAC-0001');
    const consulta = screen.getByLabelText('Buscar por nombre y apellidos');
    await usuario.type(consulta, 'Andrés Prueba');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByText('***2345');

    await usuario.click(screen.getByRole('button', { name: 'Cambiar a investigador' }));
    await waitFor(() => expect(screen.queryByText('***2345')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Buscar por nombre y apellidos')).toHaveValue('');

    await usuario.type(screen.getByLabelText('Buscar por nombre y apellidos'), 'Andrés Prueba');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await screen.findByText('***2345');
    await usuario.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await waitFor(() => expect(screen.queryByText('***2345')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Buscar por nombre y apellidos')).toHaveValue('');
  });

  it('en homónimos exige verificar identidad antes de abrir casos en Pacientes', async () => {
    const usuario = userEvent.setup();
    montarPacientes();
    await screen.findByText('PAC-0001');
    await usuario.type(screen.getByLabelText('Buscar por nombre y apellidos'), 'Andrés Prueba');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await usuario.click(await screen.findByRole('button', { name: 'Abrir paciente PAC-0101' }));

    const dialogo = within(await screen.findByRole('dialog', { name: 'Detalle del paciente' }));
    expect(
      await dialogo.findByText(
        'Selecciona el paciente correcto y verifica su identidad antes de abrir sus casos.',
      ),
    ).toBeInTheDocument();
    expect(dialogo.queryByRole('heading', { name: 'Casos clínicos' })).not.toBeInTheDocument();
    expect(dialogo.queryByText('AB-12345')).not.toBeInTheDocument();

    await usuario.click(dialogo.getByRole('button', { name: 'Verificar identidad' }));
    expect(await dialogo.findByText('AB-12345')).toBeInTheDocument();
    expect(dialogo.getByText(/1979/)).toBeInTheDocument();
    expect(dialogo.getByRole('heading', { name: 'Casos clínicos' })).toBeInTheDocument();
  });

  it('en el selector de IA un homónimo requiere verificación antes de navegar', async () => {
    const usuario = userEvent.setup();
    montarSelector();
    await screen.findByText('PAC-0001');
    await usuario.type(screen.getByLabelText('Buscar por nombre y apellidos'), 'Andrés Prueba');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));
    await usuario.click(await screen.findByRole('button', { name: 'Seleccionar PAC-0101' }));

    const dialogo = within(
      await screen.findByRole('dialog', { name: 'Verifica la identidad del paciente' }),
    );
    expect(dialogo.getByText('***2345')).toBeInTheDocument();
    expect(dialogo.queryByText('AB-12345')).not.toBeInTheDocument();
    expect(screen.queryByText('/medico/pacientes/pac-0101/inferencia')).not.toBeInTheDocument();

    await usuario.click(dialogo.getByRole('button', { name: 'Verificar identidad' }));
    expect(await dialogo.findByText('AB-12345')).toBeInTheDocument();
    await usuario.click(dialogo.getByRole('button', { name: 'Continuar al análisis' }));
    expect(await screen.findByText('/medico/pacientes/pac-0101/inferencia')).toBeInTheDocument();
  });
});
