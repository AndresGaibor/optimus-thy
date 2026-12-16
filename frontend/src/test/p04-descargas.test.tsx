import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Inferencia } from '../api/resultados';
import { ResultadosDelCaso } from '../pages/medico/ResultadosDelCaso';
import { SelectorInferencia } from '../pages/medico/resultados/SelectorInferencia';

vi.mock('../pages/medico/ResultadoInferencia', () => ({
  ResultadoInferencia: () => <div data-testid="resultado-inferencia" />,
}));

function inferencia(id: string, creado: string): Inferencia {
  return {
    id,
    imagen_id: `img-${id}`,
    modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
    resultado: 'benigno',
    confianza: 0.9,
    revisada: true,
    tiempo_ms: 100,
    ancho: 128,
    alto: 128,
    version_contrato: '1.1',
    huella_modelos: 'a'.repeat(64),
    umbrales: {},
    creado_en: creado,
    nodulos: [],
  };
}

const PRIMERA = inferencia('inf-1', '2026-06-10T14:30:00Z');
const SEGUNDA = inferencia('inf-2', '2026-06-11T14:30:00Z');
const IMAGENES = [
  {
    id: 'img-inf-1',
    caso_id: 'caso-1',
    ruta_s3: 'x',
    url: '/demo/x.svg',
    url_expira_en: 1,
    formato: 'svg',
    ancho: 128,
    alto: 128,
    tamano_bytes: 1,
    sha256: 'a'.repeat(64),
    sin_metadatos_exif_dicom: true,
    creado_en: '2026-06-10T14:00:00Z',
  },
  {
    id: 'img-inf-2',
    caso_id: 'caso-1',
    ruta_s3: 'y',
    url: '/demo/y.svg',
    url_expira_en: 1,
    formato: 'svg',
    ancho: 128,
    alto: 128,
    tamano_bytes: 1,
    sha256: 'b'.repeat(64),
    sin_metadatos_exif_dicom: true,
    creado_en: '2026-06-11T14:00:00Z',
  },
];

function pdf(cuerpo = 'pdf'): Response {
  return new Response(cuerpo, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="reporte-CASO-0001-20260610-093000-abcd.pdf"',
    },
  });
}

beforeEach(() => {
  class URLConBlob extends URL {}
  Object.assign(URLConBlob, {
    createObjectURL: vi.fn(() => 'blob:informe'),
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal('URL', URLConBlob);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function montar(seleccionadaId = PRIMERA.id, resultados: Inferencia[] = [PRIMERA, SEGUNDA]) {
  const onSeleccionar = vi.fn();
  render(
    <MemoryRouter>
      <ResultadosDelCaso
        resultados={resultados}
        casoId="caso-1"
        imagenes={IMAGENES}
        inferenciaId={seleccionadaId}
        pacienteCodigo="PAC-0001"
        casoCodigo="CASO-0001"
        onSeleccionarInferencia={onSeleccionar}
        onRefrescar={vi.fn().mockResolvedValue(undefined)}
        onRefrescarImagenes={vi.fn().mockResolvedValue(undefined)}
      />
    </MemoryRouter>,
  );
  return { onSeleccionar };
}

describe('descargas de informes P04', () => {
  it('individual usa la inferencia seleccionada y consolidado el caso, sin anunciar guardado del SO', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(pdf()).mockResolvedValueOnce(pdf());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    montar();

    expect(
      screen.getByText('Incluye todos los análisis del caso, sin imágenes'),
    ).toBeInTheDocument();
    expect(screen.getByText('Incluye el análisis seleccionado, sin imágenes.')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }),
    );
    expect(await screen.findByText(/Descarga iniciada: reporte-CASO-0001/)).toBeInTheDocument();
    expect(screen.queryByText(/descargado/i)).not.toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toContain('/casos/caso-1/inferencias/inf-1/reporte.pdf');

    await user.click(screen.getByRole('button', { name: 'Descargar informe del caso (PDF)' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1]?.[0]).toContain('/casos/caso-1/reporte.pdf');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:informe');
  });

  it('indica revisión pendiente antes de descargar sin bloquear el informe', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => pdf()),
    );
    montar(PRIMERA.id, [{ ...PRIMERA, revisada: false }, SEGUNDA]);
    expect(
      screen.getByText('El informe incluirá el estado de revisión pendiente'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }),
    ).toBeEnabled();
  });

  it('muestra error contextual sin reintento ante 403 y conserva selección', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 403 })),
    );
    const user = userEvent.setup();
    const { onSeleccionar } = montar();
    await user.click(
      screen.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }),
    );
    expect(
      await screen.findByText('No tienes permiso para descargar informes PDF'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(onSeleccionar).not.toHaveBeenCalled();
    expect(screen.getByText(/Informe solicitado:.*Swin 1.0/)).toBeInTheDocument();
  });

  it('rechaza respuesta no PDF o vacía, permite reintento y maneja 409 consolidado', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }),
      )
      .mockResolvedValueOnce(pdf());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    montar();

    await user.click(
      screen.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }),
    );
    expect(await screen.findByText('La descarga no devolvió un PDF válido')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 409 })),
    );
    await user.click(screen.getByRole('button', { name: 'Descargar informe del caso (PDF)' }));
    expect(await screen.findByText('El caso no tiene análisis para incluir')).toBeInTheDocument();
  });

  it('no muestra error de una descarga antigua al cambiar de selección', async () => {
    let resolver: (valor: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolver = resolve;
          }),
      ),
    );
    const user = userEvent.setup();
    const { onSeleccionar } = montar();
    await user.click(
      screen.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }),
    );
    await user.selectOptions(screen.getByLabelText('Análisis'), SEGUNDA.id);
    expect(onSeleccionar).toHaveBeenCalledWith(SEGUNDA.id);
    resolver(new Response('{}', { status: 403 }));
    await waitFor(() =>
      expect(
        screen.queryByText('No tienes permiso para descargar informes PDF'),
      ).not.toBeInTheDocument(),
    );
  });

  it('deshabilita acciones y explica permiso cuando no puede descargar', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(
      <SelectorInferencia
        inferencias={[PRIMERA, SEGUNDA]}
        imagenes={IMAGENES}
        seleccionadaId={PRIMERA.id}
        descargando={false}
        puedeDescargar={false}
        onSeleccionar={vi.fn()}
        onDescargar={vi.fn()}
        onDescargarConsolidado={vi.fn()}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Descargar informe de este análisis (PDF)' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descargar informe del caso (PDF)' })).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
