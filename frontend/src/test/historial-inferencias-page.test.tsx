import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HistorialInferenciasPage } from '../pages/medico/HistorialInferenciasPage';
import { partesFechaHora } from '../pages/medico/resultadosFormato';

const RESULTADO_MALIGNO = {
  id: 'inf-1',
  imagen_id: 'img-0001-aaaa',
  resultado: 'maligno',
  confianza: 0.91,
  creado_en: '2026-11-20T14:30:00Z',
  modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
  caso_id: 'caso-1',
  caso_codigo: 'CASO-0001',
  paciente_codigo: 'PAC-0001',
};

const RESULTADO_BENIGNO = {
  id: 'inf-2',
  imagen_id: 'img-0002-bbbb',
  resultado: 'benigno',
  confianza: 0.84,
  creado_en: '2026-11-19T09:15:00Z',
  modelo: { id: 'modelo-2', nombre: 'ResNet', version: '2.3' },
  caso_id: 'caso-2',
  caso_codigo: 'CASO-0002',
  paciente_codigo: 'PAC-0002',
};

const LISTA = { total: 2, items: [RESULTADO_MALIGNO, RESULTADO_BENIGNO] };

const INFERENCIAS_CASO = {
  total: 25,
  items: Array.from({ length: 25 }, (_, indice) => {
    const numero = String(indice + 1).padStart(2, '0');
    return {
      id: `inf-${numero}`,
      imagen_id: `img-${numero}-caso`,
      resultado: indice % 2 === 0 ? 'maligno' : 'benigno',
      confianza: 0.5,
      creado_en: `2026-11-${String(25 - indice).padStart(2, '0')}T10:00:00Z`,
      modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
    };
  }),
};

interface MockFetch {
  mock: { calls: Array<[RequestInfo | URL]> };
}

type Respuesta = Response | Promise<Response>;
type ManejadorFetch = (request: Request) => Respuesta;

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

function primeraLlamada(ruta: string): Request {
  const [request] = llamadasA(ruta);
  if (!request) throw new Error(`No hubo llamadas a ${ruta}`);
  return request;
}

function consultaDe(request: Request): URL {
  return new URL(request.url);
}

function instalarFetch(manejar: ManejadorFetch) {
  fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const request = input instanceof Request ? input : new Request(urlDe(input));
    const { pathname } = new URL(request.url);
    if (pathname === '/pacientes') return responder({ total: 0, items: [] });
    return manejar(request);
  }) as unknown as MockFetch;
  vi.stubGlobal('fetch', fetchMock);
}

function DetalleDelCaso() {
  const ubicacion = useLocation();
  return (
    <p>
      Detalle del caso {ubicacion.pathname}
      {ubicacion.search}
    </p>
  );
}

function montar(ruta = '/medico/historial') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/medico/historial" element={<HistorialInferenciasPage />} />
        <Route path="/medico/casos/:casoId/historial" element={<HistorialInferenciasPage />} />
        <Route path="/medico/casos/:casoId" element={<DetalleDelCaso />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  instalarFetch(() => responder(LISTA));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HistorialInferenciasPage', () => {
  it('muestra la tabla institucional con fecha, paciente, caso, imagen, predicción, confianza y modelo', async () => {
    montar();

    const tabla = await screen.findByRole('table');
    expect(within(tabla).getByRole('columnheader', { name: 'Fecha y hora' })).toBeInTheDocument();
    expect(
      within(tabla).getByRole('columnheader', { name: 'Paciente y caso' }),
    ).toBeInTheDocument();
    expect(within(tabla).getByRole('columnheader', { name: 'Imagen' })).toBeInTheDocument();
    expect(
      within(tabla).getByRole('columnheader', { name: 'Predicción del modelo' }),
    ).toBeInTheDocument();
    expect(
      within(tabla).getByRole('columnheader', { name: 'Confianza informada' }),
    ).toBeInTheDocument();
    expect(
      within(tabla).getByRole('columnheader', { name: 'Modelo y versión' }),
    ).toBeInTheDocument();
    expect(within(tabla).getByRole('columnheader', { name: 'Acciones' })).toBeInTheDocument();

    expect(within(tabla).getByText('Maligno')).toBeInTheDocument();
    expect(within(tabla).getByText('Benigno')).toBeInTheDocument();
    expect(within(tabla).getByText('PAC-0001')).toBeInTheDocument();
    expect(within(tabla).getByRole('link', { name: 'CASO-0001' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-1',
    );
    expect(within(tabla).getByText(/91\s*%/)).toBeInTheDocument();

    const fecha = partesFechaHora(RESULTADO_MALIGNO.creado_en);
    expect(within(tabla).getByText(fecha.fecha)).toBeInTheDocument();
    expect(within(tabla).getByText(fecha.hora)).toBeInTheDocument();

    expect(within(tabla).getByText('img-0001')).toBeInTheDocument();
    expect(within(tabla).getByText('Imagen completa: img-0001-aaaa')).toBeInTheDocument();
    expect(within(tabla).getByText('Swin')).toBeInTheDocument();
    expect(within(tabla).getByText('v1.0')).toBeInTheDocument();

    const consulta = consultaDe(primeraLlamada('/resultados'));
    expect(consulta.searchParams.get('limite')).toBe('20');
    expect(consulta.searchParams.get('desplazamiento')).toBe('0');
    expect(consulta.searchParams.has('paciente')).toBe(false);
    expect(consulta.searchParams.has('desde')).toBe(false);
    expect(consulta.searchParams.has('hasta')).toBe(false);
    expect(consulta.searchParams.has('clase')).toBe(false);

    expect(screen.getByText('Todos los pacientes')).toBeInTheDocument();
    expect(llamadasA('/pacientes')).toHaveLength(0);
  });

  it('pagina contra el desplazamiento del servidor y muestra el total real', async () => {
    const user = userEvent.setup();
    instalarFetch(() => responder({ total: 45, items: [RESULTADO_MALIGNO] }));
    montar();

    await screen.findByRole('table');
    expect(screen.getByText('Mostrando 1–20 de 45 inferencias')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => expect(llamadasA('/resultados')).toHaveLength(2));
    const segunda = consultaDe(primeraLlamada('/resultados'));
    expect(segunda.searchParams.get('desplazamiento')).toBe('0');
    const ultima = consultaDe(llamadasA('/resultados')[1] as Request);
    expect(ultima.searchParams.get('limite')).toBe('20');
    expect(ultima.searchParams.get('desplazamiento')).toBe('20');
    await waitFor(() =>
      expect(screen.getByText('Mostrando 21–40 de 45 inferencias')).toBeInTheDocument(),
    );
  });

  it('pagina el historial del caso en memoria, una sola petición y conserva el orden recibido', async () => {
    let peticionesCaso = 0;
    instalarFetch((request) => {
      if (new URL(request.url).pathname === '/casos/caso-1/inferencias') {
        peticionesCaso += 1;
        return responder(INFERENCIAS_CASO);
      }
      return responder(LISTA);
    });
    const user = userEvent.setup();
    montar('/medico/casos/caso-1/historial');

    expect(
      await screen.findByText('Consulta las inferencias registradas para este caso clínico.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al caso' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-1',
    );
    expect(
      screen.queryByRole('group', { name: 'Filtros del historial de inferencias' }),
    ).not.toBeInTheDocument();

    const tabla = await screen.findByRole('table');
    expect(
      within(tabla).queryByRole('columnheader', { name: 'Paciente y caso' }),
    ).not.toBeInTheDocument();
    expect(within(tabla).getByRole('columnheader', { name: 'Acciones' })).toBeInTheDocument();

    let filas = within(tabla).getAllByRole('row');
    expect(filas).toHaveLength(21);
    const primerEnlace = within(filas[1] as HTMLElement).getByRole('link', {
      name: 'Ver resultado',
    });
    expect(primerEnlace.getAttribute('href')).toBe(
      '/medico/casos/caso-1?tab=resultados&inferencia=inf-01',
    );
    expect(peticionesCaso).toBe(1);
    expect(screen.getByText('Mostrando 1–20 de 25 inferencias')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => expect(within(tabla).getAllByRole('row')).toHaveLength(6));
    filas = within(tabla).getAllByRole('row');
    const segundoEnlace = within(filas[1] as HTMLElement).getByRole('link', {
      name: 'Ver resultado',
    });
    expect(segundoEnlace.getAttribute('href')).toBe(
      '/medico/casos/caso-1?tab=resultados&inferencia=inf-21',
    );
    expect(peticionesCaso).toBe(1);
    expect(llamadasA('/resultados')).toHaveLength(0);
  });

  it('bloquea un rango de fechas inválido sin consultar ni conservar las filas anteriores', async () => {
    montar();

    await screen.findByRole('table');
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-10' } });
    await waitFor(() => expect(llamadasA('/resultados')).toHaveLength(2));
    const consultas = llamadasA('/resultados').length;

    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-12-01' } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La fecha «Desde» no puede ser posterior a la fecha «Hasta».',
    );
    expect(screen.getByLabelText('Desde')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Hasta')).toHaveAttribute('aria-invalid', 'true');
    expect(llamadasA('/resultados')).toHaveLength(consultas);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('Sin inferencias')).not.toBeInTheDocument();
  });

  it('muestra el error sin falso vacío y reintenta conservando los filtros', async () => {
    const user = userEvent.setup();
    let fallosMaligno = 0;
    instalarFetch((request) => {
      const consulta = consultaDe(request);
      if (consulta.searchParams.get('clase') === 'maligno') {
        fallosMaligno += 1;
        if (fallosMaligno === 1) return responder({ detail: 'fallo interno' }, 500);
      }
      return responder(LISTA);
    });
    montar();

    await screen.findByRole('table');
    await user.selectOptions(screen.getByLabelText('Clase'), 'maligno');

    expect(await screen.findByText('No se pudieron cargar las inferencias')).toBeInTheDocument();
    expect(screen.queryByText('Sin inferencias')).not.toBeInTheDocument();
    expect(screen.getByText('Comprueba la conexión y vuelve a intentarlo.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    const tabla = await screen.findByRole('table');
    expect(within(tabla).getByText('Maligno')).toBeInTheDocument();
    const ultima = consultaDe(llamadasA('/resultados').at(-1) as Request);
    expect(ultima.searchParams.get('clase')).toBe('maligno');
    expect(ultima.searchParams.get('desplazamiento')).toBe('0');
    expect(fallosMaligno).toBe(2);
  });

  it('descarta la respuesta lenta de un filtro anterior', async () => {
    const user = userEvent.setup();
    let resolverAnterior: (() => void) | null = null;
    instalarFetch((request) => {
      const clase = consultaDe(request).searchParams.get('clase');
      if (clase === 'maligno') {
        return new Promise<Response>((resolver) => {
          resolverAnterior = () => resolver(responder({ total: 1, items: [RESULTADO_MALIGNO] }));
        });
      }
      if (clase === 'benigno') return responder({ total: 1, items: [RESULTADO_BENIGNO] });
      return responder(LISTA);
    });
    montar();

    await screen.findByRole('table');
    await user.selectOptions(screen.getByLabelText('Clase'), 'maligno');
    await user.selectOptions(screen.getByLabelText('Clase'), 'benigno');

    await waitFor(() => {
      const tabla = screen.getByRole('table');
      expect(within(tabla).getByText('Benigno')).toBeInTheDocument();
      expect(within(tabla).queryByText('Maligno')).not.toBeInTheDocument();
    });

    await act(async () => {
      resolverAnterior?.();
      await Promise.resolve();
    });

    const tabla = screen.getByRole('table');
    expect(within(tabla).getByText('Benigno')).toBeInTheDocument();
    expect(within(tabla).queryByText('Maligno')).not.toBeInTheDocument();
  });

  it('limpia los cuatro filtros y vuelve al primer desplazamiento', async () => {
    const user = userEvent.setup();
    instalarFetch(() => responder({ total: 45, items: [RESULTADO_MALIGNO] }));
    montar();

    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() =>
      expect(
        consultaDe(llamadasA('/resultados').at(-1) as Request).searchParams.get('desplazamiento'),
      ).toBe('20'),
    );

    await user.selectOptions(screen.getByLabelText('Clase'), 'maligno');
    await waitFor(() =>
      expect(consultaDe(llamadasA('/resultados').at(-1) as Request).searchParams.get('clase')).toBe(
        'maligno',
      ),
    );
    expect(
      consultaDe(llamadasA('/resultados').at(-1) as Request).searchParams.get('desplazamiento'),
    ).toBe('0');

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-30' } });
    await waitFor(() =>
      expect(consultaDe(llamadasA('/resultados').at(-1) as Request).searchParams.get('hasta')).toBe(
        '2026-11-30',
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    await waitFor(() => {
      const ultima = consultaDe(llamadasA('/resultados').at(-1) as Request);
      expect(ultima.searchParams.has('paciente')).toBe(false);
      expect(ultima.searchParams.has('desde')).toBe(false);
      expect(ultima.searchParams.has('hasta')).toBe(false);
      expect(ultima.searchParams.has('clase')).toBe(false);
      expect(ultima.searchParams.get('desplazamiento')).toBe('0');
    });
    expect(screen.getByLabelText('Desde')).toHaveValue('');
    expect(screen.getByLabelText('Hasta')).toHaveValue('');
    expect(screen.getByLabelText('Clase')).toHaveValue('');
    expect(screen.getByText('Todos los pacientes')).toBeInTheDocument();
  });

  it('navega a la inferencia concreta del caso con «Ver resultado»', async () => {
    const user = userEvent.setup();
    montar();

    const tabla = await screen.findByRole('table');
    const enlace = within(tabla).getAllByRole('link', { name: 'Ver resultado' })[0] as HTMLElement;
    expect(enlace).toHaveAttribute('href', '/medico/casos/caso-1?tab=resultados&inferencia=inf-1');

    await user.click(enlace);

    expect(
      await screen.findByText(
        'Detalle del caso /medico/casos/caso-1?tab=resultados&inferencia=inf-1',
      ),
    ).toBeInTheDocument();
  });

  it('muestra «Sin clasificar» para una clase desconocida y una raya sin confianza', async () => {
    instalarFetch(() =>
      responder({
        total: 1,
        items: [{ ...RESULTADO_MALIGNO, id: 'inf-raro', resultado: 'otra_clase', confianza: null }],
      }),
    );
    montar();

    const tabla = await screen.findByRole('table');
    const fila = within(tabla).getByText('Sin clasificar').closest('tr');
    expect(fila).not.toBeNull();
    expect(within(fila as HTMLElement).getByText('—')).toBeInTheDocument();
    expect(
      within(fila as HTMLElement).queryByText('Sin nódulos detectados'),
    ).not.toBeInTheDocument();
  });
});
