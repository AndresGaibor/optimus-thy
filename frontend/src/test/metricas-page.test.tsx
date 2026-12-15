import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { MetricasModelo } from '../api/metricas';
import { MetricasPage } from '../pages/investigador/MetricasPage';

const MODELO_ID = '7f3a1c92-aaaa-bbbb-cccc-000000000001';
const FILA: MetricasModelo = {
  modelo: {
    id: MODELO_ID,
    nombre: 'Swin',
    version: '1.2.0',
    hash_pesos: 'b'.repeat(64),
  },
  total: 4,
  acepta: 1,
  corrige: 1,
  descarta: 1,
  pendiente: 1,
  acuerdo: 0.25,
  muestra: {
    unidad: 'inferencia',
    total: 4,
    positivos: 2,
    negativos: 1,
    excluidos: 1,
    referencia: 'decision_medica',
  },
  roc_motivo: 'La decisión médica no es una referencia diagnóstica independiente.',
  por_resultado: [
    { resultado: 'benigno', total: 2, acepta: 1, corrige: 0, descarta: 0, pendiente: 1 },
    { resultado: 'maligno', total: 1, acepta: 0, corrige: 1, descarta: 0, pendiente: 0 },
    { resultado: 'sin_nodulo', total: 1, acepta: 0, corrige: 0, descarta: 1, pendiente: 0 },
  ],
  roc: { auc: null, puntos: [] },
  distribucion: [
    { rango: '0.0-0.2', negativos: 0, positivos: 0 },
    { rango: '0.2-0.4', negativos: 1, positivos: 1 },
    { rango: '0.4-0.6', negativos: 0, positivos: 0 },
    { rango: '0.6-0.8', negativos: 1, positivos: 0 },
    { rango: '0.8-1.0', negativos: 0, positivos: 1 },
  ],
};

let fetchMock: Mock<typeof fetch>;

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function ultimaUrl(): URL {
  const llamada = fetchMock.mock.calls.at(-1);
  if (!llamada) throw new Error('No se hizo ninguna petición');
  const [recurso] = llamada;
  return new URL(recurso instanceof Request ? recurso.url : String(recurso));
}

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>().mockResolvedValue(responder([FILA]));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

async function abrirComparativa() {
  const titulo = await screen.findByRole('heading', { name: 'Comparación entre modelos' });
  const panel = titulo.closest('section');
  if (!panel) throw new Error('No se encontró el panel comparativo');
  expect(within(panel).queryByRole('table')).toBeNull();
  await userEvent.setup().click(within(panel).getByRole('button', { name: 'Tabla' }));
  return screen.findByRole('table', { name: 'Comparación entre modelos' });
}

describe('métricas de acuerdo del investigador', () => {
  it('abre en Comparación y muestra el detalle del modelo al elegir su pestaña', async () => {
    let resolver: ((respuesta: Response) => void) | undefined;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolver = resolve;
      }),
    );
    const usuario = userEvent.setup();
    render(<MetricasPage />);

    expect(screen.getByRole('status', { name: 'Cargando métricas' })).toBeInTheDocument();
    resolver?.(responder([FILA]));

    const tabComparacion = screen.getByRole('tab', { name: 'Comparación' });
    expect(tabComparacion).toHaveAttribute('aria-selected', 'true');
    expect(await abrirComparativa()).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Composición de la revisión por modelo/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Curva ROC exploratoria')).not.toBeInTheDocument();
    expect(screen.queryByText('ROC y AUC ocultas')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Secciones de métricas' }),
    ).not.toBeInTheDocument();

    await usuario.click(screen.getByRole('tab', { name: 'Detalle del modelo' }));

    const matriz = await screen.findByRole('table', {
      name: /Matriz de decisiones del modelo Swin/i,
    });
    expect(within(matriz).getByText('Sin nódulos')).toBeInTheDocument();
    expect(screen.getByText('Composición de la revisión')).toBeInTheDocument();
    expect(screen.getAllByText(/25\s?%/).length).toBeGreaterThan(0);
    expect(screen.getByText('Distribuciones válidas')).toBeInTheDocument();
  });

  it('vuelve a Gráfico desde la tabla y conserva el foco en el botón', async () => {
    const usuario = userEvent.setup();
    render(<MetricasPage />);
    const tabla = await abrirComparativa();
    const panel = tabla.closest('section');
    if (!panel) throw new Error('No se encontró el panel comparativo');
    const botonGrafico = within(panel).getByRole('button', { name: 'Gráfico' });

    await usuario.click(botonGrafico);

    expect(
      screen.queryByRole('table', { name: 'Comparación entre modelos' }),
    ).not.toBeInTheDocument();
    expect(botonGrafico).toHaveFocus();
    expect(within(panel).getByRole('img', { name: /Swin/i })).toBeInTheDocument();
  });

  it('muestra la cohorte aplicada que llega en la URL', async () => {
    window.history.replaceState(
      {},
      '',
      '/investigador/metricas?cohorte_id=cohorte-1&cohorte_nombre=Cohorte%20pedi%C3%A1trica',
    );
    render(<MetricasPage />);

    expect(await screen.findByText('Cohorte aplicada')).toBeInTheDocument();
    expect(screen.getByText('Cohorte pediátrica')).toBeInTheDocument();
  });

  it('no duplica la v cuando la versión del modelo ya la incluye', async () => {
    fetchMock.mockResolvedValueOnce(
      responder([{ ...FILA, modelo: { ...FILA.modelo, version: 'v1-prueba' } }]),
    );
    render(<MetricasPage />);

    expect((await screen.findAllByText(/v1-prueba/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/vv1-prueba/)).not.toBeInTheDocument();
  });

  it('muestra el estado vacío sin modelos', async () => {
    fetchMock.mockResolvedValueOnce(responder([]));
    render(<MetricasPage />);

    expect(
      await screen.findByRole('heading', { name: 'Sin métricas disponibles' }),
    ).toBeInTheDocument();
  });

  it('expone un error genérico y vuelve a consultar al reintentar', async () => {
    const usuario = userEvent.setup();
    fetchMock
      .mockRejectedValueOnce(new Error('detalle interno'))
      .mockResolvedValueOnce(responder([FILA]));
    render(<MetricasPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudieron cargar las métricas',
    );
    expect(screen.queryByText('detalle interno')).not.toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await abrirComparativa()).toBeInTheDocument();
  });

  it('envía filtros de fecha y modelo al servidor', async () => {
    const usuario = userEvent.setup();
    render(<MetricasPage />);
    await abrirComparativa();

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-01-01' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-01-31' } });
    await usuario.selectOptions(screen.getByLabelText('Modelo'), MODELO_ID);

    await waitFor(() => {
      expect(ultimaUrl().searchParams.get('desde')).toBe('2026-01-01');
      expect(ultimaUrl().searchParams.get('hasta')).toBe('2026-01-31');
      expect(ultimaUrl().searchParams.get('modelo')).toBe(MODELO_ID);
    });
  });

  it('documenta definiciones y limitaciones en Metodología', async () => {
    const usuario = userEvent.setup();
    render(<MetricasPage />);
    await abrirComparativa();

    await usuario.click(screen.getByRole('tab', { name: 'Metodología' }));

    expect(screen.getByRole('heading', { name: 'Metodología' })).toBeInTheDocument();
    expect(screen.getByText('Aceptación entre revisadas')).toBeInTheDocument();
    expect(screen.getByText('Unidad de análisis')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Limitaciones' })).toBeInTheDocument();
    expect(screen.getByText(/no un estándar diagnóstico independiente/i)).toBeInTheDocument();
  });
});
