import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditoriaPage } from '../pages/admin/AuditoriaPage';
import { fechaHora } from '../lib/fecha';
import { eventosOk } from '../mocks/auditoria';

interface FetchMock {
  mock: { calls: unknown[][] };
  mockResolvedValueOnce: (value: unknown) => unknown;
  mockResolvedValue: (value: unknown) => unknown;
  mockImplementation: (implementacion: (url: string) => Promise<Response>) => unknown;
}

function responderJson(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function montarApp() {
  return render(
    <MemoryRouter initialEntries={['/administrador/auditoria']}>
      <AuditoriaPage />
    </MemoryRouter>,
  );
}

async function montarConEventos() {
  montarApp();
  await screen.findByRole('table', { name: 'Eventos de auditoría' });
}

describe('auditoría admin', () => {
  let fetchMock: FetchMock;

  beforeEach(() => {
    vi.restoreAllMocks();
    fetchMock = vi.fn(() => Promise.resolve(responderJson(eventosOk))) as unknown as FetchMock;
    (globalThis as unknown as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
    fetchMock.mockResolvedValueOnce(
      responderJson({
        total: 1,
        items: [{ id: 'u-ana', correo: 'ana@example.test', nombre: 'Ana', activo: true }],
      }),
    );
  });

  it('muestra el evento traducido y deja el código técnico para el detalle', async () => {
    await montarConEventos();

    expect(screen.getAllByText('Sesión iniciada').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Consultó una inferencia').length).toBeGreaterThan(0);
    expect(screen.queryByText('AUTH.SESSION_START')).toBeNull();

    const fecha = fechaHora('2026-06-10T14:32:00Z');
    if (!fecha) throw new Error('fecha inválida');
    expect(screen.getAllByText(fecha).length).toBeGreaterThan(0);
    expect(screen.getAllByText(fecha)[0]?.closest('td')?.textContent).toBe(fecha);
  });

  it('abre el detalle en un panel lateral, conserva los filtros y lo cierra con Escape', async () => {
    const usuario = userEvent.setup();
    await montarConEventos();

    await usuario.selectOptions(screen.getByLabelText('Usuario'), 'u-ana');

    const [primero] = screen.getAllByRole('button', { name: /ver detalle de «sesión iniciada»/i });
    if (!primero) throw new Error('sin eventos');
    await usuario.click(primero);

    const panel = await screen.findByRole('dialog', { name: /sesión iniciada/i });
    expect(panel).toHaveTextContent('AUTH.SESSION_START');
    expect(panel).toHaveTextContent('ana@example.test');
    expect(panel).toHaveTextContent('Rol registrado en el evento');
    expect(panel).toHaveTextContent('Administrador');
    expect(screen.getByLabelText('Usuario')).toHaveValue('u-ana');

    await usuario.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('Usuario')).toHaveValue('u-ana');
  });

  it('avisa y no muestra la tabla cuando la fecha inicial es posterior a la final', async () => {
    const usuario = userEvent.setup();
    await montarConEventos();

    await usuario.type(screen.getByLabelText('Desde'), '2026-06-11');
    await usuario.type(screen.getByLabelText('Hasta'), '2026-06-10');

    expect(await screen.findByText(/la fecha inicial no puede ser posterior/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
    expect(screen.getByLabelText('Desde')).toHaveAttribute('aria-invalid', 'true');
  });

  it('identifica el recurso, la IP y el equipo en el detalle', async () => {
    const usuario = userEvent.setup();
    await montarConEventos();
    expect(screen.queryByRole('columnheader', { name: /ip de origen/i })).not.toBeInTheDocument();

    const [boton] = screen.getAllByRole('button', {
      name: /ver detalle de «consultó una inferencia»/i,
    });
    if (!boton) throw new Error('sin evento de inferencia');
    await usuario.click(boton);

    const panel = await screen.findByRole('dialog', { name: /consultó una inferencia/i });
    expect(panel).toHaveTextContent('11111111-2222-3333-4444-555555555555');
    expect(panel).toHaveTextContent('PAC-000123 · CAS-2026-0042');
    expect(panel).toHaveTextContent('190.15.20.30');
    expect(panel).toHaveTextContent('Mozilla/5.0 (X11; Linux x86_64)');
    expect(panel).toHaveTextContent('Modelo');
    expect(panel).toHaveTextContent('optimus-thy');
    expect(panel).toHaveTextContent('Consulta');
  });

  it('muestra los recursos concretos y el antes/después de la ficha', async () => {
    fetchMock.mockImplementation((entrada: string) => {
      const url = String(entrada);
      if (url.includes('/usuarios')) {
        return Promise.resolve(responderJson({ total: 0, items: [] }));
      }
      if (url.includes('/cambio')) {
        return Promise.resolve(
          responderJson({
            version: 2,
            creado_en: '2026-06-10T15:20:00Z',
            autor_id: 'u-ana',
            campos: [{ campo: 'tsh', antes: '1.0', despues: '2.5' }],
          }),
        );
      }
      return Promise.resolve(
        responderJson({
          total: 1,
          items: [
            {
              id: 99,
              ocurrido_en: '2026-06-10T15:18:00Z',
              usuario_id: 'u-ana',
              accion: 'PATIENTS.RECORD_UPDATE',
              entidad: 'CASE',
              entidad_id: '11111111-2222-3333-4444-555555555555',
              entidad_etiqueta: 'CAS-2026-0042',
              direccion_ip: null,
              user_agent: null,
              detalles: { ficha_version_id: 'v-1', changed_fields: 'tsh' },
              recursos: [
                {
                  id: '11111111-2222-3333-4444-555555555555',
                  tipo: 'CASE',
                  etiqueta: 'CAS-2026-0042',
                },
              ],
            },
          ],
        }),
      );
    });

    const usuario = userEvent.setup();
    await montarConEventos();
    const [boton] = screen.getAllByRole('button', {
      name: /ver detalle de «modificó una ficha clínica»/i,
    });
    if (!boton) throw new Error('sin evento de ficha');
    await usuario.click(boton);

    const panel = await screen.findByRole('dialog', { name: /modificó una ficha clínica/i });
    expect(within(panel).getAllByText('CAS-2026-0042')).toHaveLength(1);
    expect(within(panel).getByText('Registros afectados')).toBeInTheDocument();
    expect(await within(panel).findByText('1.0')).toBeInTheDocument();
    expect(within(panel).getByText('2.5')).toBeInTheDocument();
  });

  it('permite limpiar los filtros aplicados', async () => {
    const usuario = userEvent.setup();
    await montarConEventos();

    await usuario.selectOptions(screen.getByLabelText('Usuario'), 'u-ana');
    await usuario.click(screen.getByRole('button', { name: /limpiar filtros/i }));

    expect(screen.getByLabelText('Usuario')).toHaveValue('');
    expect(screen.queryByRole('button', { name: /limpiar filtros/i })).toBeNull();
  });
});
