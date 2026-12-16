import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SelectorPaciente } from '../pages/medico/inferencia/SelectorPaciente';

const PACIENTES = [
  { id: 'p1', codigo: 'PAC-0001', creado_en: '2026-05-01T09:00:00Z', total_casos: 2 },
  { id: 'p2', codigo: 'PAC-0002', creado_en: '2026-05-02T09:00:00Z', total_casos: 1 },
  { id: 'p3', codigo: 'PAC-0003', creado_en: '2026-05-03T09:00:00Z', total_casos: 0 },
];
const CASO = {
  id: 'c3',
  codigo: 'CASO-003',
  paciente_id: 'p3',
  paciente_codigo: 'PAC-0003',
  creado_en: '2026-05-04T09:00:00Z',
};

function responderJson(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function urlDe(entrada: RequestInfo | URL): URL {
  return new URL(entrada instanceof Request ? entrada.url : String(entrada), 'http://localhost');
}

function Destino() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
}

function montarApp() {
  return render(
    <MemoryRouter initialEntries={['/medico/inferencia']}>
      <Routes>
        <Route path="/medico/inferencia" element={<SelectorPaciente />} />
        <Route path="/medico/pacientes/:id/inferencia" element={<Destino />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('selector de paciente para inferencia', () => {
  let peticiones: URL[];

  beforeEach(() => {
    peticiones = [];
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn(async (entrada: RequestInfo | URL) => {
      const url = urlDe(entrada);
      peticiones.push(url);
      return responderJson({ total: 45, items: PACIENTES });
    }) as typeof fetch;
  });

  it('usa el listado compartido y no selecciona automáticamente', async () => {
    montarApp();

    expect(
      await screen.findByRole('heading', { name: 'Selecciona un paciente' }),
    ).toBeInTheDocument();
    expect(peticiones.some((url) => url.searchParams.get('limite') === '20')).toBe(true);
    expect(screen.queryByText('/medico/pacientes/p1/inferencia')).not.toBeInTheDocument();
    expect(screen.getByText('PAC-0001')).toBeInTheDocument();
    expect(screen.getByText('PAC-0003')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear caso para PAC-0003' })).toBeInTheDocument();
  });

  it('deja que la página del paciente solicite la elección entre varios casos', async () => {
    const user = userEvent.setup();
    montarApp();

    await user.click(await screen.findByRole('button', { name: 'Abrir análisis de PAC-0001' }));
    expect(await screen.findByText('/medico/pacientes/p1/inferencia')).toBeInTheDocument();
  });

  it('incluye el identificador cuando el paciente tiene un solo caso', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn(async (entrada: RequestInfo | URL) => {
      const url = urlDe(entrada);
      if (url.pathname.endsWith('/pacientes/p2')) {
        return responderJson({ ...PACIENTES[1], casos: [{ ...CASO, id: 'c2' }] });
      }
      return responderJson({ total: 45, items: PACIENTES });
    }) as typeof fetch;
    montarApp();

    await user.click(await screen.findByRole('button', { name: 'Abrir análisis de PAC-0002' }));
    expect(await screen.findByText('/medico/pacientes/p2/inferencia?caso=c2')).toBeInTheDocument();
  });

  it('crea el primer caso y abre análisis con el caso recién creado', async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn(async (entrada: RequestInfo | URL) => {
      const url = urlDe(entrada);
      if (url.pathname.endsWith('/pacientes/p3/casos')) return responderJson(CASO, 201);
      if (url.pathname.endsWith('/pacientes/p3')) {
        return responderJson({ ...PACIENTES[2], casos: [CASO] });
      }
      return responderJson({ total: 45, items: PACIENTES });
    }) as typeof fetch;
    montarApp();

    await user.click(await screen.findByRole('button', { name: 'Crear caso para PAC-0003' }));
    expect(await screen.findByText('/medico/pacientes/p3/inferencia?caso=c3')).toBeInTheDocument();
  });
});
