import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CasoDetalle } from '../api/casos';
import type { CasoResumen, PacienteDetalle } from '../api/pacientes';
import { CasoEncabezado } from '../pages/medico/CasoEncabezado';
import { CasoResumen as CasoResumenPanel } from '../pages/medico/CasoResumen';
import { PacientesPage } from '../pages/medico/PacientesPage';
import { PacienteSinCasos } from '../pages/medico/inferencia/EstadosDelPaciente';

const permisosSesion = vi.hoisted(() => ({
  permisos: ['paciente.leer', 'paciente.escribir'] as string[],
}));

vi.mock('../session/SessionContext', () => ({
  usePermisosSesion: () => permisosSesion.permisos,
  useSesionOpcional: () => null,
}));

const PACIENTE = {
  id: 'paciente-1',
  codigo: 'PAC-0001',
  creado_en: '2026-05-01T09:00:00Z',
  total_casos: 2,
  archivado_en: null,
};

function casoResumen(id: string, codigo: string, creado_en: string): CasoResumen {
  return {
    id,
    codigo,
    paciente_id: PACIENTE.id,
    paciente_codigo: PACIENTE.codigo,
    creado_en,
  };
}

const CASOS = [
  casoResumen('caso-antiguo', 'CASO-0001', '2026-01-01T09:00:00Z'),
  casoResumen('caso-reciente', 'CASO-0002', '2026-06-01T09:00:00Z'),
];

function detallePaciente(overrides: Partial<PacienteDetalle> = {}): PacienteDetalle {
  return {
    ...PACIENTE,
    casos: CASOS,
    ...overrides,
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getRequest(input: RequestInfo | URL): Request {
  return input instanceof Request ? input.clone() : new Request(input);
}

function instalarApi({
  paciente = detallePaciente(),
  crear = async () => json({ id: 'caso-devuelto', codigo: 'CASO-0003' }, 201),
  alObtenerPaciente,
}: {
  paciente?: PacienteDetalle;
  crear?: (solicitud: Request, intento: number) => Promise<Response>;
  alObtenerPaciente?: (intento: number, base: PacienteDetalle) => PacienteDetalle | Response;
} = {}) {
  let casosConsultados = 0;
  let intentosCreacion = 0;
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const solicitud = getRequest(input);
    const url = new URL(solicitud.url);

    if (solicitud.method === 'GET' && url.pathname.endsWith('/pacientes')) {
      return intentosCreacion > 0
        ? json({ detail: 'error de recarga' }, 500)
        : json({ total: 1, items: [paciente] });
    }
    if (solicitud.method === 'GET' && url.pathname.endsWith(`/pacientes/${PACIENTE.id}`)) {
      casosConsultados += 1;
      const respuesta = alObtenerPaciente?.(casosConsultados, paciente);
      return respuesta instanceof Response ? respuesta : json(respuesta ?? paciente);
    }
    if (solicitud.method === 'POST' && url.pathname.endsWith(`/pacientes/${PACIENTE.id}/casos`)) {
      intentosCreacion += 1;
      return crear(solicitud, intentosCreacion);
    }
    return json({ detail: 'ruta no configurada' }, 404);
  });
  globalThis.fetch = fetchMock as typeof fetch;
  return {
    fetchMock,
    intentos: () => intentosCreacion,
    consultasPaciente: () => casosConsultados,
  };
}

function RutaCaso() {
  const { casoId = '' } = useParams();
  const location = useLocation();
  const caso: CasoDetalle = {
    id: casoId,
    codigo: 'CASO-0003',
    paciente_id: PACIENTE.id,
    paciente_codigo: PACIENTE.codigo,
    creado_en: '2026-12-15T09:00:00Z',
    tiene_ficha: false,
    documentos: 0,
    imagenes: 0,
    consentimientos: 0,
  };
  return (
    <>
      <p data-testid="ruta-caso">{`${location.pathname}${location.search}`}</p>
      <CasoEncabezado caso={caso} errorExportacion={null} onErrorExportacion={() => {}} />
    </>
  );
}

function montarPacientes(ruta = '/medico/pacientes') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/medico/pacientes" element={<PacientesPage />} />
        <Route path="/medico/casos/:casoId" element={<RutaCaso />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function abrirDetalle(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: `Abrir ficha de ${PACIENTE.codigo}` }),
  );
  return screen.findByRole('dialog', { name: 'Detalle del paciente' });
}

afterEach(() => {
  vi.restoreAllMocks();
  permisosSesion.permisos = ['paciente.leer', 'paciente.escribir'];
});

describe('P03-A paciente y caso', () => {
  it('ofrece Nuevo caso con historial, bloquea doble envío y navega al ID recibido', async () => {
    const api = instalarApi();
    const user = userEvent.setup();
    montarPacientes('/medico/pacientes?pagina=3&orden=creado_en&direccion=desc');

    const dialogo = await abrirDetalle(user);
    expect(within(dialogo).getByRole('button', { name: 'Nuevo caso' })).toBeInTheDocument();
    const filasCasos = within(dialogo).getAllByText(/CASO-000[12]/);
    expect(filasCasos[0]).toHaveTextContent('CASO-0002');

    await user.click(within(dialogo).getByRole('button', { name: 'Nuevo caso' }));
    expect(
      within(dialogo).getByText(/Confirma que este es el paciente correcto/),
    ).toBeInTheDocument();
    const confirmar = within(dialogo).getByRole('button', { name: 'Confirmar y crear caso' });
    await user.dblClick(confirmar);

    expect(await screen.findByTestId('ruta-caso')).toHaveTextContent(
      '/medico/casos/caso-devuelto?tab=ficha',
    );
    expect(api.intentos()).toBe(1);
    const solicitud = api.fetchMock.mock.calls
      .map(([input]) => getRequest(input))
      .find((request) => request.method === 'POST');
    expect(await solicitud?.json()).toEqual({ clave_idempotencia: expect.any(String) });
  });

  it('reconcilia un POST incierto con GET y usa el caso nuevo sin duplicar', async () => {
    const casoReconciliado = casoResumen('caso-reconciliado', 'CASO-0003', '2026-12-15T09:00:00Z');
    const api = instalarApi({
      crear: async () => {
        throw new TypeError('network error');
      },
      alObtenerPaciente: (intento, base) =>
        intento === 1 ? base : { ...base, casos: [...base.casos, casoReconciliado] },
    });
    const user = userEvent.setup();
    montarPacientes();
    const dialogo = await abrirDetalle(user);

    await user.click(within(dialogo).getByRole('button', { name: 'Nuevo caso' }));
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar y crear caso' }));

    expect(await screen.findByTestId('ruta-caso')).toHaveTextContent(
      '/medico/casos/caso-reconciliado?tab=ficha',
    );
    expect(api.intentos()).toBe(1);
    expect(api.consultasPaciente()).toBe(2);
  });

  it.each([
    {
      nombre: 'archivado',
      permisos: ['paciente.leer'],
      paciente: detallePaciente({ archivado_en: '2026-11-01T12:00:00Z' }),
    },
    {
      nombre: 'sin permiso de escritura',
      permisos: ['paciente.leer'],
      paciente: detallePaciente(),
    },
  ])('no ofrece creación cuando el paciente está $nombre', async ({ permisos, paciente }) => {
    permisosSesion.permisos = permisos;
    instalarApi({ paciente });
    const user = userEvent.setup();
    montarPacientes();
    const dialogo = await abrirDetalle(user);

    expect(
      within(dialogo).queryByRole('button', { name: /Nuevo caso|Crear primer caso/ }),
    ).not.toBeInTheDocument();
  });

  it('reutiliza la clave idempotente al reintentar la creación del primer caso', async () => {
    const claves: string[] = [];
    let intentos = 0;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const solicitud = getRequest(input);
      const cuerpo = (await solicitud.clone().json()) as { clave_idempotencia: string };
      claves.push(cuerpo.clave_idempotencia);
      intentos += 1;
      if (intentos === 1) throw new TypeError('network error');
      return json({ id: 'caso-nuevo', codigo: 'CASO-0003' }, 201);
    }) as unknown as typeof fetch;
    const onCasoCreado = vi.fn();
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PacienteSinCasos
          paciente={detallePaciente({ total_casos: 0, casos: [] })}
          onCasoCreado={onCasoCreado}
        />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Crear caso' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Crear caso' }));

    await waitFor(() => expect(onCasoCreado).toHaveBeenCalledTimes(1));
    expect(claves).toHaveLength(2);
    expect(claves[0]).toBeTruthy();
    expect(claves[1]).toBe(claves[0]);
  });

  it('ofrece Crear primer caso sin historial', async () => {
    instalarApi({ paciente: detallePaciente({ total_casos: 0, casos: [] }) });
    const user = userEvent.setup();
    montarPacientes();
    const dialogo = await abrirDetalle(user);

    expect(within(dialogo).getByRole('button', { name: 'Crear primer caso' })).toBeInTheDocument();
  });

  it('muestra conteos de ecografías y análisis enlazados a sus pestañas, sin Documentos', () => {
    const caso: CasoDetalle = {
      id: 'caso-1',
      codigo: 'CASO-0001',
      paciente_id: PACIENTE.id,
      paciente_codigo: PACIENTE.codigo,
      creado_en: '2026-05-01T09:00:00Z',
      tiene_ficha: true,
      documentos: 7,
      imagenes: 3,
      consentimientos: 0,
    };
    render(
      <MemoryRouter>
        <CasoResumenPanel
          caso={caso}
          cargandoCaso={false}
          errorCaso={null}
          cantidadResultados={2}
          cargandoResultados={false}
          errorResultados={null}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: '3 ecografías' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-1?tab=ecografias',
    );
    expect(screen.getByRole('link', { name: '2 análisis' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-1?tab=resultados',
    );
    expect(
      screen.queryByText(/Documentos|Estudios cargados|Adjuntos clínicos/),
    ).not.toBeInTheDocument();
  });
});
