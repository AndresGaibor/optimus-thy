import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NoduloInferencia, ResultadoGuardado } from '../api/resultados';
import { ComparacionResultadosPage } from '../pages/medico/ComparacionResultadosPage';

function nodulo(cambios: Partial<NoduloInferencia> = {}): NoduloInferencia {
  return {
    indice: 0,
    clase: 'maligno',
    confianza: 0.8,
    probabilidad_benigno: 0.2,
    probabilidad_maligno: 0.8,
    caja: { x: null, y: null, w: null, h: null },
    region_analizada: null,
    pixeles_mascara: null,
    artefactos: {
      mascara_url: null,
      mgac_url: null,
      xml_url: null,
      superposicion_url: null,
    },
    ...cambios,
  };
}

function inferencia(cambios: Partial<ResultadoGuardado> = {}): ResultadoGuardado {
  return {
    id: 'inf-1',
    imagen_id: 'img-1',
    modelo: { id: 'modelo-swin', nombre: 'Swin', version: '1.0' },
    resultado: 'maligno',
    confianza: 0.9,
    revisada: false,
    tiempo_ms: null,
    ancho: null,
    alto: null,
    version_contrato: null,
    huella_modelos: null,
    umbrales: null,
    creado_en: '2026-11-20T10:00:00Z',
    nodulos: [],
    caso_id: 'caso-1',
    caso_codigo: 'CASO-0001',
    paciente_codigo: 'PAC-0001',
    ...cambios,
  };
}

const SWIN = { id: 'modelo-swin', nombre: 'Swin', version: '1.0' };
const RESNET = { id: 'modelo-resnet', nombre: 'ResNet', version: '2.3' };
const DENSENET = { id: 'modelo-densenet', nombre: 'DenseNet', version: '1.4' };

interface MockFetch {
  mock: { calls: Array<[RequestInfo | URL]> };
}

let fetchMock: MockFetch;

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function urlDe(input: unknown): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  if (input instanceof Request) return input.url;
  return '';
}

function llamadasA(ruta: string): Request[] {
  return fetchMock.mock.calls
    .map(([input]) => input)
    .filter((input): input is Request => input instanceof Request)
    .filter((request) => new URL(request.url).pathname === ruta);
}

function instalarFetch(resultados: () => Response | Promise<Response>) {
  fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const { pathname } = new URL(urlDe(input));
    if (pathname === '/resultados') return resultados();
    return responder({ total: 0, items: [] });
  }) as unknown as MockFetch;
  vi.stubGlobal('fetch', fetchMock);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function Ubicacion() {
  const location = useLocation();
  return <p>{`${location.pathname}${location.search}`}</p>;
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/medico/comparacion']}>
      <Routes>
        <Route path="/medico/comparacion" element={<ComparacionResultadosPage />} />
        <Route path="/medico/casos/:casoId" element={<Ubicacion />} />
      </Routes>
    </MemoryRouter>,
  );
}

function resumen(): HTMLElement {
  return screen.getByRole('region', { name: 'Resumen de la comparación' });
}

function cifra(etiqueta: string): string {
  const termino = within(resumen()).getByText(etiqueta);
  return termino.nextElementSibling?.textContent?.trim() ?? '';
}

function detalleDe(imagen: string): Promise<HTMLElement> {
  return screen.findByRole('region', { name: `Imagen ${imagen}` });
}

function matrizDe(imagen: string): HTMLElement {
  return screen.getByRole('region', { name: `Comparación de la imagen ${imagen}` });
}

describe('ComparacionResultadosPage', () => {
  it('marca que dos versiones coinciden y conserva ambas columnas', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({ id: 'inf-swin', modelo: SWIN }),
          inferencia({ id: 'inf-resnet', modelo: RESNET, confianza: 0.88 }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    expect(within(detalle).getByText('Coinciden')).toBeInTheDocument();
    expect(
      within(detalle).getByText('Las versiones consultadas asignan la misma clase a la imagen.'),
    ).toBeInTheDocument();

    const tabla = within(detalle).getByRole('table');
    expect(within(tabla).getByText('Swin')).toBeInTheDocument();
    expect(within(tabla).getByText('ResNet')).toBeInTheDocument();
    expect(within(tabla).getAllByText('IA: maligno')).toHaveLength(2);

    expect(cifra('Imágenes')).toBe('1');
    expect(cifra('Comparables')).toBe('1');
    expect(cifra('Coincidencias')).toBe('1');
    expect(cifra('Discrepancias')).toBe('0');
    expect(cifra('Sin comparación')).toBe('0');

    expect(llamadasA('/resultados')).toHaveLength(1);
    expect(new URL(llamadasA('/resultados')[0]!.url).searchParams.get('limite')).toBe('50');
  });

  it('marca discrepancias y destaca solo la fila de predicción', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({ id: 'inf-swin', modelo: SWIN }),
          inferencia({ id: 'inf-resnet', modelo: RESNET, resultado: 'benigno', confianza: 0.81 }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    expect(within(detalle).getByText('Difieren')).toBeInTheDocument();
    expect(
      within(detalle).getByText(
        'Las versiones consultadas asignan clases distintas a la misma imagen.',
      ),
    ).toBeInTheDocument();

    const tabla = within(detalle).getByRole('table');
    expect(within(tabla).getByText('IA: maligno')).toBeInTheDocument();
    expect(within(tabla).getByText('IA: benigno')).toBeInTheDocument();

    const filaPrediccion = within(tabla).getByRole('row', { name: /Predicción del modelo/ });
    expect(filaPrediccion).toHaveClass('bg-warning/10');

    expect(cifra('Discrepancias')).toBe('1');
    expect(cifra('Comparables')).toBe('1');
  });

  it('conserva varias ejecuciones de una misma versión como filas sin comparación', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({ id: 'alfa-1111111', modelo: SWIN }),
          inferencia({ id: 'beta-2222222', modelo: SWIN, creado_en: '2026-11-21T10:00:00Z' }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    expect(within(detalle).getByText('Sin comparación')).toBeInTheDocument();
    expect(
      within(detalle).getByText(
        'Los resultados consultados pertenecen a una sola versión de modelo.',
      ),
    ).toBeInTheDocument();

    const tabla = within(detalle).getByRole('table');
    expect(within(tabla).getAllByRole('columnheader')).toHaveLength(3);
    expect(within(tabla).getAllByRole('link', { name: /Ver resultado/ })).toHaveLength(2);
    expect(within(tabla).getByText('id alfa-111')).toBeInTheDocument();
    expect(within(tabla).getByText('id beta-222')).toBeInTheDocument();

    expect(cifra('Imágenes')).toBe('1');
    expect(cifra('Comparables')).toBe('0');
    expect(cifra('Sin comparación')).toBe('1');
  });

  it('muestra una columna por cada una de tres inferencias', async () => {
    instalarFetch(() =>
      responder({
        total: 3,
        items: [
          inferencia({ id: 'inf-swin', modelo: SWIN }),
          inferencia({ id: 'inf-resnet', modelo: RESNET }),
          inferencia({ id: 'inf-dense', modelo: DENSENET, resultado: 'benigno' }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    const tabla = within(detalle).getByRole('table');

    expect(within(tabla).getAllByRole('columnheader')).toHaveLength(4);
    expect(within(tabla).getByText('Swin')).toBeInTheDocument();
    expect(within(tabla).getByText('ResNet')).toBeInTheDocument();
    expect(within(tabla).getByText('DenseNet')).toBeInTheDocument();
    expect(within(detalle).getAllByRole('link', { name: /Ver resultado/ })).toHaveLength(3);
  });

  it('marca No verificable y deja el grupo fuera de los contadores', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({ id: 'inf-swin', modelo: SWIN, resultado: 'indeterminado' }),
          inferencia({ id: 'inf-resnet', modelo: RESNET }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    expect(within(detalle).getByText('No verificable')).toBeInTheDocument();
    expect(
      within(detalle).getByText(/queda fuera del cálculo de coincidencias y discrepancias/),
    ).toBeInTheDocument();

    expect(cifra('Imágenes')).toBe('1');
    expect(cifra('Comparables')).toBe('0');
    expect(cifra('Coincidencias')).toBe('0');
    expect(cifra('Discrepancias')).toBe('0');
    expect(cifra('Sin comparación')).toBe('0');
    expect(
      within(resumen()).getByText(/queda fuera de Coincidencias y Discrepancias/),
    ).toBeInTheDocument();
  });

  it('ignora probabilidades inválidas, conserva el cero real y no inventa ausentes', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({
            id: 'inf-swin',
            modelo: SWIN,
            confianza: 0.93,
            nodulos: [
              nodulo({ probabilidad_benigno: 1.4, probabilidad_maligno: 0 }),
              nodulo({ indice: 1, probabilidad_benigno: 0.6, probabilidad_maligno: 0.2 }),
            ],
          }),
          inferencia({
            id: 'inf-resnet',
            modelo: RESNET,
            confianza: null,
            nodulos: [nodulo({ probabilidad_benigno: 0, probabilidad_maligno: null })],
          }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    const tabla = within(detalle).getByRole('table');

    expect(within(tabla).getByText('60%')).toBeInTheDocument();
    expect(within(tabla).getByText('20%')).toBeInTheDocument();
    expect(within(tabla).getByText('0%')).toBeInTheDocument();
    expect(within(tabla).getByText('No disponible')).toBeInTheDocument();
    expect(within(tabla).getByText('—')).toBeInTheDocument();
  });

  it('calcula máximos independientes por probabilidad y lo explica', async () => {
    instalarFetch(() =>
      responder({
        total: 1,
        items: [
          inferencia({
            nodulos: [
              nodulo({ probabilidad_benigno: 0.9, probabilidad_maligno: 0.2 }),
              nodulo({ indice: 1, probabilidad_benigno: 0.1, probabilidad_maligno: 0.8 }),
            ],
          }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    const tabla = within(detalle).getByRole('table');
    const filaBenigno = within(tabla).getByRole('row', { name: /Máx\. prob\. benigno/ });
    const filaMaligno = within(tabla).getByRole('row', { name: /Máx\. prob\. maligno/ });

    expect(within(filaBenigno).getByText('90%')).toBeInTheDocument();
    expect(within(filaMaligno).getByText('80%')).toBeInTheDocument();
    expect(
      within(detalle).getByText(/pueden corresponder a nódulos diferentes/),
    ).toBeInTheDocument();
  });

  it('explica el truncamiento cuando el total supera la ventana', async () => {
    const items = Array.from({ length: 25 }, (_, indice) => [
      inferencia({ id: `inf-${indice}-a`, imagen_id: `img-${indice}`, modelo: SWIN }),
      inferencia({ id: `inf-${indice}-b`, imagen_id: `img-${indice}`, modelo: RESNET }),
    ]).flat();
    instalarFetch(() => responder({ total: 120, items }));
    montar();

    await screen.findByText(/Se recibieron 50 de 120/);
    expect(
      screen.getByText(/pueden estar incompletos porque otras inferencias quedaron fuera/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/nunca/)).not.toBeInTheDocument();
    expect(cifra('Imágenes')).toBe('25');
    expect(cifra('Coincidencias')).toBe('25');
    expect(llamadasA('/resultados')).toHaveLength(1);
  });

  it('filtra en el cliente, reubica la selección y no vuelve a pedir datos', async () => {
    instalarFetch(() =>
      responder({
        total: 5,
        items: [
          inferencia({ id: 'inf-a', imagen_id: 'img-1', modelo: SWIN }),
          inferencia({ id: 'inf-b', imagen_id: 'img-1', modelo: RESNET, resultado: 'benigno' }),
          inferencia({ id: 'inf-c', imagen_id: 'img-2', modelo: SWIN }),
          inferencia({ id: 'inf-d', imagen_id: 'img-2', modelo: RESNET }),
          inferencia({ id: 'inf-e', imagen_id: 'img-3', modelo: SWIN }),
        ],
      }),
    );
    const user = userEvent.setup();
    montar();

    await detalleDe('img-1');
    const primero = screen.getByRole('button', { name: /Imagen img-1\b.*PAC-0001/ });
    expect(primero).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Solo coincidencias' }));

    await detalleDe('img-2');
    const segundo = screen.getByRole('button', { name: /Imagen img-2\b.*PAC-0001/ });
    expect(segundo).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.queryByRole('button', { name: /Imagen img-1\b.*PAC-0001/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'La imagen seleccionada no está en este filtro; se muestra la primera imagen disponible (img-2).',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Solo coincidencias' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Sin comparación' }));
    await detalleDe('img-3');
    expect(within(matrizDe('img-3')).getAllByRole('columnheader')).toHaveLength(2);

    expect(llamadasA('/resultados')).toHaveLength(1);
  });

  it('abre el caso de la inferencia con la pestaña y el identificador codificados', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({ id: 'inf-1', modelo: SWIN }),
          inferencia({ id: 'inf-2', modelo: RESNET }),
        ],
      }),
    );
    const user = userEvent.setup();
    montar();

    const detalle = await detalleDe('img-1');
    await user.click(within(detalle).getByRole('link', { name: 'Ver resultado de Swin v1.0' }));

    expect(
      await screen.findByText('/medico/casos/caso-1?tab=resultados&inferencia=inf-1'),
    ).toBeInTheDocument();
  });

  it('muestra el error con reintento y no lo mezcla con el estado vacío', async () => {
    let intentos = 0;
    instalarFetch(() => {
      intentos += 1;
      return intentos === 1
        ? responder({ detail: 'fallo interno' }, 500)
        : responder({ total: 1, items: [inferencia({ imagen_id: 'img-nueva' })] });
    });
    const user = userEvent.setup();
    montar();

    expect(await screen.findByText('No se pudo cargar la comparación')).toBeInTheDocument();
    expect(screen.getByText('Comprueba la conexión y vuelve a intentarlo.')).toBeInTheDocument();
    expect(screen.queryByText('Sin resultados para comparar')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Imagen img-nueva' })).toBeInTheDocument();
    expect(intentos).toBe(2);
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  it('muestra el estado vacío cuando no hay resultados', async () => {
    instalarFetch(() => responder({ total: 0, items: [] }));
    montar();

    expect(await screen.findByText('Sin resultados para comparar')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Resumen de la comparación' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filtrar imágenes' })).not.toBeInTheDocument();
  });

  it('no muestra ceros del resumen durante la carga inicial', async () => {
    let resolver: (respuesta: Response) => void = () => undefined;
    const pendiente = new Promise<Response>((resolve) => {
      resolver = resolve;
    });
    instalarFetch(() => pendiente);
    montar();

    expect(await screen.findByText('Cargando comparación')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Resumen de la comparación' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Sin resultados para comparar')).not.toBeInTheDocument();

    resolver(responder({ total: 1, items: [inferencia()] }));
    expect(await screen.findByRole('heading', { name: 'Imagen img-1' })).toBeInTheDocument();
  });

  it('separa la misma imagen en casos distintos y advierte el conflicto', async () => {
    instalarFetch(() =>
      responder({
        total: 2,
        items: [
          inferencia({ id: 'inf-a', caso_id: 'caso-1', caso_codigo: 'CASO-0001' }),
          inferencia({
            id: 'inf-b',
            caso_id: 'caso-2',
            caso_codigo: 'CASO-0002',
            paciente_codigo: 'PAC-0002',
          }),
        ],
      }),
    );
    montar();

    const detalle = await detalleDe('img-1');
    expect(within(detalle).getByText('Imagen compartida entre casos')).toBeInTheDocument();
    expect(screen.getAllByText('Imagen presente en más de un caso')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /Imagen img-1\b.*PAC-000/ })).toHaveLength(2);
  });
});
