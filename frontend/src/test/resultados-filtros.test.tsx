import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResultadosPage } from '../pages/medico/ResultadosPage';

afterEach(() => vi.unstubAllGlobals());

describe('filtros institucionales de resultados', () => {
  it('no consulta el servidor mientras el rango personalizado sea inválido', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ total: 0, items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/medico/resultados']}>
        <ResultadosPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    fetchMock.mockClear();

    fireEvent.change(screen.getByLabelText('Período'), { target: { value: 'personalizado' } });
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-06-12' } });
    fetchMock.mockClear();
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-06-11' } });

    expect(await screen.findByRole('alert')).toHaveTextContent(/no puede ser posterior/i);
    expect(screen.getByLabelText('Período')).toHaveValue('personalizado');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envía juntos clasificación y revisión al servidor', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ total: 0, items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter initialEntries={['/medico/resultados']}>
        <ResultadosPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText('Clasificación de IA'), {
      target: { value: 'maligno' },
    });
    fireEvent.change(screen.getByLabelText('Revisión médica'), { target: { value: 'pendiente' } });

    await waitFor(() => {
      const ultima = fetchMock.mock.calls.at(-1)?.[0];
      expect(ultima).toBeDefined();
      const direccion = ultima instanceof Request ? ultima.url : String(ultima);
      const url = new URL(direccion, window.location.origin);
      expect(url.searchParams.get('clase')).toBe('maligno');
      expect(url.searchParams.get('revision')).toBe('pendiente');
    });
  });
});
