import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SelectorPaciente } from '../pages/medico/inferencia/SelectorPaciente';

const PACIENTES = [
  { id: 'p1', codigo: 'PAC-0001', creado_en: '2026-05-01T09:00:00Z', total_casos: 2 },
  { id: 'p2', codigo: 'PAC-0002', creado_en: '2026-05-02T09:00:00Z', total_casos: 1 },
  { id: 'p3', codigo: 'PAC-0003', creado_en: '2026-05-03T09:00:00Z', total_casos: 0 },
];

function responderJson(cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function montarApp() {
  return render(
    <MemoryRouter initialEntries={['/medico/inferencia']}>
      <Routes>
        <Route path="/medico/inferencia" element={<SelectorPaciente />} />
        <Route path="/medico/pacientes/:id/inferencia" element={<p>Destino de inferencia</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('selector de paciente para inferencia', () => {
  let peticiones: string[];

  beforeEach(() => {
    peticiones = [];
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn(async (entrada: unknown) => {
      const url =
        typeof entrada === 'object' && entrada !== null && 'url' in entrada
          ? String((entrada as { url: unknown }).url)
          : String(entrada);
      peticiones.push(url);
      if (url.includes('/pacientes')) {
        return responderJson({ total: 45, items: PACIENTES });
      }
      return responderJson({});
    }) as unknown as typeof fetch;
  });

  it('usa 20 pacientes por página y no selecciona automáticamente', async () => {
    montarApp();

    expect(await screen.findByRole('heading', { name: 'Inferencia de IA' })).toBeInTheDocument();
    expect(screen.getByText(/Selecciona un paciente y un caso/)).toBeInTheDocument();
    expect(peticiones.some((url) => url.includes('limite=20'))).toBe(true);
    expect(screen.queryByText('Destino de inferencia')).not.toBeInTheDocument();
    expect(screen.getByText('PAC-0001')).toBeInTheDocument();
    expect(screen.getByText('PAC-0003')).toBeInTheDocument();
  });

  it('selecciona explícitamente y navega a la inferencia del paciente', async () => {
    const user = userEvent.setup();
    montarApp();

    await user.click(await screen.findByRole('button', { name: 'Seleccionar PAC-0002' }));
    expect(await screen.findByText('Destino de inferencia')).toBeInTheDocument();
  });

  it('permite abrir un paciente sin casos para crear el primero', async () => {
    const user = userEvent.setup();
    montarApp();

    expect(await screen.findByText('Sin casos')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seleccionar PAC-0003' }));
    expect(await screen.findByText('Destino de inferencia')).toBeInTheDocument();
  });
});
