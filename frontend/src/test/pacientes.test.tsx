import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PacientesPage } from '../pages/medico/PacientesPage';
import { SelectorPaciente } from '../pages/medico/inferencia/SelectorPaciente';

const PACIENTE = {
  id: 'p1',
  codigo: 'PAC-0001',
  creado_en: '2026-05-01T09:00:00Z',
  total_casos: 2,
  archivado_en: null,
};

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function urlOf(input: RequestInfo | URL): URL {
  return new URL(input instanceof Request ? input.url : String(input), 'http://localhost');
}

function RouteTarget() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
}

function mountPage(initialEntry = '/medico/pacientes') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <PacientesPage />
    </MemoryRouter>,
  );
}

function mountSelector() {
  return render(
    <MemoryRouter initialEntries={['/medico/inferencia']}>
      <Routes>
        <Route path="/medico/inferencia" element={<SelectorPaciente />} />
        <Route path="/medico/pacientes/:id/inferencia" element={<RouteTarget />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('listado y selector de pacientes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn(async () => json({ total: 1, items: [PACIENTE] })) as typeof fetch;
  });

  it('envía el orden al servidor y reinicia la página al cambiarlo', async () => {
    const user = userEvent.setup();
    mountPage('/medico/pacientes?pagina=2');
    await screen.findByRole('button', { name: 'Ordenar por código de paciente' });

    const primeraConsulta = vi.mocked(globalThis.fetch).mock.calls[0]?.[0];
    expect(urlOf(primeraConsulta as RequestInfo | URL).searchParams.get('orden')).toBe('codigo');
    expect(urlOf(primeraConsulta as RequestInfo | URL).searchParams.get('direccion')).toBe('asc');
    expect(urlOf(primeraConsulta as RequestInfo | URL).searchParams.get('desplazamiento')).toBe(
      '20',
    );

    await user.click(screen.getByRole('button', { name: 'Ordenar por código de paciente' }));
    await waitFor(() => {
      const consultas = vi
        .mocked(globalThis.fetch)
        .mock.calls.map(([input]) => urlOf(input as RequestInfo | URL));
      expect(
        consultas.some(
          (url) =>
            url.pathname.endsWith('/pacientes') &&
            url.searchParams.get('orden') === 'codigo' &&
            url.searchParams.get('direccion') === 'desc' &&
            url.searchParams.get('desplazamiento') === '0',
        ),
      ).toBe(true);
    });
  });

  it('envía los pacientes con varios casos a elegir el caso sin añadir uno a la URL', async () => {
    const user = userEvent.setup();
    mountSelector();

    expect(
      await screen.findByRole('heading', { name: 'Selecciona un paciente' }),
    ).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Abrir análisis de PAC-0001' }));
    expect(await screen.findByText('/medico/pacientes/p1/inferencia')).toBeInTheDocument();
  });
});
