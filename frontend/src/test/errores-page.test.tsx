import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Errores } from '../api/errores';
import { ErroresPage } from '../pages/investigador/ErroresPage';
import { modelosInvestigacionDemo } from '../mocks/investigador';

const DATOS: Errores = {
  total: 2,
  falsos_positivos: 1,
  falsos_negativos: 1,
  items: [
    {
      id: '11111111-1111-1111-1111-111111111111',
      tipo: 'falso_positivo',
      creado_en: '2025-06-01T12:00:00Z',
      caso_id: '22222222-2222-2222-2222-222222222222',
      caso_codigo: 'CASO-0001',
      paciente_codigo: 'PAC-0001',
      modelo: {
        id: '33333333-3333-3333-3333-333333333333',
        nombre: 'Swin',
        version: '1.2.0',
        hash_pesos: 'b'.repeat(64),
      },
      imagen: { id: '44444444-4444-4444-4444-444444444444', hash_sha256: 'a'.repeat(64) },
      resultado: 'maligno',
      resultado_corregido: 'benigno',
      confianza: 0.91,
    },
    {
      id: '55555555-5555-5555-5555-555555555555',
      tipo: 'falso_negativo',
      creado_en: '2025-06-02T12:00:00Z',
      caso_id: '22222222-2222-2222-2222-222222222222',
      caso_codigo: 'CASO-0002',
      paciente_codigo: 'PAC-0002',
      modelo: {
        id: '33333333-3333-3333-3333-333333333333',
        nombre: 'Swin',
        version: '1.2.0',
        hash_pesos: 'b'.repeat(64),
      },
      imagen: { id: '66666666-6666-6666-6666-666666666666', hash_sha256: 'c'.repeat(64) },
      resultado: 'benigno',
      resultado_corregido: 'maligno',
      confianza: null,
    },
  ],
};

const AGREGADOS = {
  total: 2,
  falsos_positivos: 1,
  falsos_negativos: 1,
  por_modelo: [
    {
      id: '33333333-3333-3333-3333-333333333333',
      nombre: 'Swin',
      version: '1.2.0',
      total: 2,
      falsos_positivos: 1,
      falsos_negativos: 1,
    },
  ],
  por_periodo: [{ periodo: '2025-06', total: 2, falsos_positivos: 1, falsos_negativos: 1 }],
};

let fetchMock: Mock<typeof fetch>;

const MODELO = {
  id: '33333333-3333-3333-3333-333333333333',
  nombre: 'Swin',
  version: '1.2.0',
  hash_pesos: 'b'.repeat(64),
};

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function esModelos(recurso: RequestInfo | URL): boolean {
  return String(recurso instanceof Request ? recurso.url : recurso).includes(
    '/investigacion/modelos',
  );
}

function esAgregados(recurso: RequestInfo | URL): boolean {
  return String(recurso instanceof Request ? recurso.url : recurso).includes(
    '/investigacion/errores/agregados',
  );
}

function ultimaUrlErrores(): URL {
  const llamadas = fetchMock.mock.calls
    .map(([recurso]) => String(recurso instanceof Request ? recurso.url : recurso))
    .filter((url) => new URL(url, 'http://local').pathname.endsWith('/investigacion/errores'));
  const ultima = llamadas.at(-1);
  if (!ultima) throw new Error('No se hizo ninguna petición de errores');
  return new URL(ultima, 'http://local');
}

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>().mockImplementation((recurso) => {
    if (esModelos(recurso)) return Promise.resolve(responder([MODELO]));
    if (esAgregados(recurso)) return Promise.resolve(responder(AGREGADOS));
    return Promise.resolve(responder(DATOS));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('análisis de errores del investigador', () => {
  it('el filtro demo ofrece cada modelo una sola vez', async () => {
    fetchMock.mockImplementation((recurso) => {
      if (esModelos(recurso)) return Promise.resolve(responder(modelosInvestigacionDemo));
      if (esAgregados(recurso)) return Promise.resolve(responder(AGREGADOS));
      return Promise.resolve(responder(DATOS));
    });

    render(<ErroresPage />);

    const selector = await screen.findByLabelText('Modelo');
    const ids = within(selector)
      .getAllByRole('option')
      .slice(1)
      .map((opcion) => opcion.getAttribute('value'));

    expect(new Set(ids).size).toBe(ids.length);
  });
  it('muestra los contadores y distingue falsos positivos de negativos', async () => {
    render(<ErroresPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando errores');

    const tabla = await screen.findByRole('table', { name: /corregidas por el médico/i });
    expect(tabla).toBeVisible();
    expect(
      screen.getByText('Totales del periodo: 1 falso positivo · 1 falso negativo'),
    ).toBeInTheDocument();
    expect(await screen.findByText(/un único período con datos/i)).toBeInTheDocument();
    expect(screen.queryByText('Evolución mensual de discrepancias')).toBeNull();
    expect(screen.getByText(/no son diagnósticos validados/i)).toBeInTheDocument();
    const filas = within(tabla).getAllByRole('row').slice(1);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toHaveTextContent('Falso positivo');
    expect(filas[0]).toHaveTextContent('Maligno');
    expect(filas[0]).toHaveTextContent('Benigno');
    expect(filas[1]).toHaveTextContent('Falso negativo');
    expect(filas[1]).toHaveTextContent('—');
  });

  it('envía fechas, modelo y tipo al servidor', async () => {
    const usuario = userEvent.setup();
    render(<ErroresPage />);
    await screen.findByRole('table', { name: /corregidas por el médico/i });
    await screen.findByRole('option', { name: 'Swin v1.2.0' });

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2025-06-01' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2025-06-30' } });
    await usuario.selectOptions(screen.getByLabelText('Modelo'), MODELO.id);
    await usuario.selectOptions(screen.getByLabelText('Tipo de error'), 'falso_negativo');

    await waitFor(() => {
      const url = ultimaUrlErrores();
      expect(url.searchParams.get('tipo')).toBe('falso_negativo');
      expect(url.searchParams.get('desde')).toBe('2025-06-01');
      expect(url.searchParams.get('hasta')).toBe('2025-06-30');
      expect(url.searchParams.get('modelo')).toBe(MODELO.id);
      expect(url.searchParams.get('limite')).toBe('25');
      expect(url.searchParams.get('desplazamiento')).toBe('0');
    });
  });

  it('avanza de página con el desplazamiento del servidor', async () => {
    const usuario = userEvent.setup();
    fetchMock.mockImplementation((recurso) => {
      if (esModelos(recurso)) return Promise.resolve(responder([MODELO]));
      if (esAgregados(recurso)) return Promise.resolve(responder({ ...AGREGADOS, total: 60 }));
      return Promise.resolve(responder({ ...DATOS, total: 60 }));
    });
    render(<ErroresPage />);
    await screen.findByRole('table', { name: /corregidas por el médico/i });

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => {
      expect(ultimaUrlErrores().searchParams.get('desplazamiento')).toBe('25');
    });
  });

  it('muestra el estado vacío cuando no hay correcciones', async () => {
    fetchMock.mockImplementation((recurso) => {
      if (esModelos(recurso)) return Promise.resolve(responder([MODELO]));
      if (esAgregados(recurso)) {
        return Promise.resolve(
          responder({
            total: 0,
            falsos_positivos: 0,
            falsos_negativos: 0,
            por_modelo: [],
            por_periodo: [],
          }),
        );
      }
      return Promise.resolve(
        responder({ total: 0, falsos_positivos: 0, falsos_negativos: 0, items: [] }),
      );
    });

    render(<ErroresPage />);

    expect(await screen.findByText('Sin errores registrados')).toBeInTheDocument();
    expect(screen.getByText('0 errores')).toBeInTheDocument();
  });

  it('expone un error genérico y reintenta', async () => {
    const usuario = userEvent.setup();
    let fallarErrores = true;
    fetchMock.mockImplementation((recurso) => {
      if (esModelos(recurso)) return Promise.resolve(responder([MODELO]));
      if (esAgregados(recurso)) return Promise.resolve(responder(AGREGADOS));
      if (fallarErrores) {
        fallarErrores = false;
        return Promise.resolve(responder({ error: { code: 'boom' } }, 500));
      }
      return Promise.resolve(responder(DATOS));
    });

    render(<ErroresPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los errores');
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('table', { name: /corregidas por el médico/i })).toBeVisible();
  });
});
