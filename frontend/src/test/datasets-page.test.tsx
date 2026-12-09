import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CasoAnonimizado, Dataset, DatasetResumen } from '../api/datasets';
import { DatasetsPage } from '../pages/investigador/DatasetsPage';

const HUELLA_A = 'a1b2c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdef';
const HUELLA_B = 'f0e1d2c3b4a5968778695a4b3c2d1e0f1234567890abcdef1234567890abcdef';

const RESUMEN_A: DatasetResumen = {
  id: 'ds-1',
  nombre: 'Cohorte tiroides 2026',
  descripcion: 'Casos con consentimiento de investigación.',
  total_casos: 12,
  k: 5,
  k_efectivo: 5,
  huella: HUELLA_A,
  criterios: {
    institucion: 'Hospital Docente',
    cohorte_nombre: 'Tiroides 2026',
    edad_min: 18,
  },
  creado_en: '2026-06-10T14:32:00Z',
};

const RESUMEN_B: DatasetResumen = {
  ...RESUMEN_A,
  id: 'ds-2',
  nombre: 'Seguimiento pediátrico',
  descripcion: 'Controles posteriores al tratamiento.',
  total_casos: 8,
  k: 6,
  huella: HUELLA_B,
  criterios: {
    institucion: 'Hospital Docente',
    cohorte_nombre: 'Seguimiento pediátrico',
    edad_max: 17,
  },
  creado_en: '2026-05-02T09:00:00Z',
};

const FILA: CasoAnonimizado = {
  sujeto: 'S-001',
  edad_rango: '45-54',
  mes_caso: '2026-05',
  mes_tsh: '2026-05',
  tsh: 2.4,
  tsh_unidad: 'µUI/mL',
  mes_t3: '2026-05',
  t3: 1.2,
  t3_unidad: 'ng/mL',
  mes_t4: '2026-05',
  t4: 8.1,
  t4_unidad: 'µg/dL',
  tamano_nodulo_mm: 14,
  lateralidad: 'derecho',
  tirads: 'TR4',
  bethesda: 'V',
  cie10: 'E04.1',
  tipo_diagnostico: 'benigno',
  tipo_consulta: 'primera',
};

const DETALLE_A: Dataset = { ...RESUMEN_A, items: [FILA] };

interface FetchMock {
  mock: { calls: Array<[string | Request, RequestInit | undefined]> };
  mockResolvedValueOnce: (valor: Response) => unknown;
}

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

let fetchMock: FetchMock;

beforeEach(() => {
  fetchMock = vi.fn(() =>
    Promise.resolve(responder({ total: 2, items: [RESUMEN_A, RESUMEN_B] })),
  ) as unknown as FetchMock;
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function ultimaUrl(): string {
  const llamada = fetchMock.mock.calls.at(-1);
  if (!llamada) throw new Error('sin peticiones');
  const peticion = llamada[0];
  return typeof peticion === 'string' ? peticion : peticion.url;
}

function tarjetaDe(nombre: string): HTMLElement {
  const titulo = screen.getByRole('heading', { name: nombre });
  const tarjeta = titulo.closest('li');
  if (!tarjeta) throw new Error(`sin tarjeta para ${nombre}`);
  return tarjeta;
}

describe('consulta de datasets seudonimizados', () => {
  it('lista los conjuntos con cohorte, origen, estado y registros', async () => {
    render(<DatasetsPage />);

    expect(
      await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Seguimiento pediátrico' })).toBeInTheDocument();
    expect(ultimaUrl()).toBe('http://localhost:8000/investigacion/datasets');

    const tarjeta = tarjetaDe('Cohorte tiroides 2026');
    expect(within(tarjeta).getByText('12')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Tiroides 2026')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Hospital Docente')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Publicado')).toBeInTheDocument();
    expect(screen.getByText('2 conjuntos · más reciente primero')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /crear|eliminar|borrar|editar/i })).toBeNull();
  });

  it('abre el detalle con filas seudonimizadas, variables y metadatos al elegir un conjunto', async () => {
    const usuario = userEvent.setup();
    render(<DatasetsPage />);
    await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' });

    fetchMock.mockResolvedValueOnce(responder(DETALLE_A));
    await usuario.click(screen.getByRole('button', { name: 'Abrir Cohorte tiroides 2026' }));

    const tabla = await screen.findByRole('table', { name: 'Filas seudonimizadas del dataset' });
    expect(within(tabla).getByText('S-001')).toBeInTheDocument();
    expect(within(tabla).getByText('45-54')).toBeInTheDocument();
    expect(within(tabla).getByText('2.4 µUI/mL')).toBeInTheDocument();
    expect(within(tabla).getByText('TR4')).toBeInTheDocument();
    expect(within(tabla).getByText('E04.1')).toBeInTheDocument();
    expect(within(tabla).queryByText('Documento')).toBeNull();
    expect(within(tabla).queryByText('Paciente')).toBeNull();
    expect(screen.getByText('Vista autorizada')).toBeInTheDocument();
    expect(screen.getByText(/es seudonimizado, no anónimo/)).toBeInTheDocument();
    expect(screen.getByText('Variables publicadas')).toBeInTheDocument();
    expect(within(tabla).queryByRole('columnheader', { name: 'T3' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Exploración del dataset' })).toHaveFocus();
    await usuario.selectOptions(screen.getByLabelText('Columnas'), 'todas');
    expect(within(tabla).getByRole('columnheader', { name: 'T3' })).toBeInTheDocument();
    expect(screen.getByText('k mínimo / efectivo')).toBeInTheDocument();
    expect(ultimaUrl()).toBe('http://localhost:8000/investigacion/datasets/ds-1');

    expect(screen.queryByRole('button', { name: 'Abrir Cohorte tiroides 2026' })).toBeNull();
    expect(screen.queryByText('2 conjuntos · más reciente primero')).toBeNull();
    await usuario.click(screen.getByRole('button', { name: 'Volver al catálogo' }));
    expect(
      await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Catálogo' })).toHaveFocus();
  });

  it('muestra el estado vacío cuando no hay datasets', async () => {
    fetchMock.mockResolvedValueOnce(responder({ total: 0, items: [] }));

    render(<DatasetsPage />);

    expect(await screen.findByText('Sin datasets')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('muestra el error de la lista y recupera los datos al reintentar', async () => {
    fetchMock.mockResolvedValueOnce(responder({ error: { code: 'internal_error' } }, 500));
    const usuario = userEvent.setup();

    render(<DatasetsPage />);

    expect(
      await screen.findByText('No se pudieron cargar los datasets. Reintenta la operación.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cohorte tiroides 2026' })).toBeNull();

    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/reintenta la operación/i)).toBeNull();
  });

  it('muestra la huella abreviada y conserva la completa fuera de la vista', async () => {
    const usuario = userEvent.setup();
    render(<DatasetsPage />);
    await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' });

    fetchMock.mockResolvedValueOnce(responder(DETALLE_A));
    await usuario.click(screen.getByRole('button', { name: 'Abrir Cohorte tiroides 2026' }));

    expect(await screen.findByText('a1b2c3d4e5f60718…')).toBeInTheDocument();
    expect(screen.queryByText(HUELLA_A)).toBeNull();
  });

  it('muestra el error del detalle y reintenta la consulta', async () => {
    const usuario = userEvent.setup();
    render(<DatasetsPage />);
    await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' });

    fetchMock.mockResolvedValueOnce(responder({ error: { code: 'internal_error' } }, 500));
    await usuario.click(screen.getByRole('button', { name: 'Abrir Cohorte tiroides 2026' }));

    expect(
      await screen.findByText('No se pudo abrir el dataset. Reintenta la operación.'),
    ).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(responder(DETALLE_A));
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('table', { name: 'Filas seudonimizadas del dataset' }),
    ).toBeInTheDocument();
    expect(ultimaUrl()).toBe('http://localhost:8000/investigacion/datasets/ds-1');
  });

  it('exporta el dataset en CSV y ofrece la descarga', async () => {
    const usuario = userEvent.setup();
    const crear = vi.fn(() => 'blob:dataset');
    const revocar = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: crear, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revocar, configurable: true });
    render(<DatasetsPage />);
    await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' });

    fetchMock.mockResolvedValueOnce(responder(DETALLE_A));
    await usuario.click(screen.getByRole('button', { name: 'Abrir Cohorte tiroides 2026' }));
    await screen.findByRole('table', { name: 'Filas seudonimizadas del dataset' });

    fetchMock.mockResolvedValueOnce(
      new Response(new Blob(['# ficha\nsujeto\nS-001\n']), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="dataset-cohorte.csv"',
        },
      }),
    );
    await usuario.click(screen.getByRole('button', { name: 'Exportar' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Exportación lista: Cohorte tiroides 2026 (CSV).',
    );
    expect(crear).toHaveBeenCalledTimes(1);
    expect(revocar).toHaveBeenCalledWith('blob:dataset');
    expect(ultimaUrl()).toBe(
      'http://localhost:8000/investigacion/datasets/ds-1/exportar?formato=csv',
    );
  });

  it('exporta en JSON cuando se elige ese formato', async () => {
    const usuario = userEvent.setup();
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:x'),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
    render(<DatasetsPage />);
    await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' });

    fetchMock.mockResolvedValueOnce(responder(DETALLE_A));
    await usuario.click(screen.getByRole('button', { name: 'Abrir Cohorte tiroides 2026' }));
    await screen.findByRole('table', { name: 'Filas seudonimizadas del dataset' });

    await usuario.selectOptions(screen.getByLabelText('Formato de exportación'), 'json');
    fetchMock.mockResolvedValueOnce(
      new Response(new Blob(['{"ficha":{},"filas":[]}']), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    await usuario.click(screen.getByRole('button', { name: 'Exportar' }));

    expect(await screen.findByRole('status')).toHaveTextContent('(JSON)');
    expect(ultimaUrl()).toContain('formato=json');
  });

  it('avisa cuando el rol no puede exportar', async () => {
    const usuario = userEvent.setup();
    render(<DatasetsPage />);
    await screen.findByRole('heading', { name: 'Cohorte tiroides 2026' });

    fetchMock.mockResolvedValueOnce(responder(DETALLE_A));
    await usuario.click(screen.getByRole('button', { name: 'Abrir Cohorte tiroides 2026' }));
    await screen.findByRole('table', { name: 'Filas seudonimizadas del dataset' });

    fetchMock.mockResolvedValueOnce(responder({ error: { code: 'forbidden' } }, 403));
    await usuario.click(screen.getByRole('button', { name: 'Exportar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu rol no permite exportar datasets.',
    );
    expect(screen.queryByRole('status')).toBeNull();
  });
});
