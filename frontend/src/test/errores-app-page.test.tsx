import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type {
  ErrorAppDetalle,
  ErrorAppEstadisticas,
  ErrorAppGrupo,
  ErrorAppLista,
} from '../api/observabilidad';
import { ErroresAppPage } from '../pages/admin/ErroresAppPage';

const HUELLA = 'a'.repeat(64);

const GRUPO: ErrorAppGrupo = {
  huella: HUELLA,
  origen: 'frontend',
  tipo: 'TypeError',
  mensaje: 'Fallo simulado en la prueba',
  ruta: '/medico/casos/:id',
  ocurrencias: 2,
  primera_en: '2026-06-10T12:00:00Z',
  ultima_en: '2026-06-10T15:00:00Z',
  resuelto: false,
  resuelto_en: null,
  severidad: 'error',
  componente: 'ui',
  codigo_http: null,
  codigo_error: 'render_error',
};

const ESTADISTICAS: ErrorAppEstadisticas = {
  pendientes: 1,
  resueltos: 0,
  ocurrencias_24h: 2,
  ocurrencias_7d: 2,
  ocurrencias_totales: 2,
  por_dia: [{ fecha: '2026-06-10', total: 2, errores: 2, avisos: 0 }],
  top_rutas: [{ etiqueta: '/medico/casos/:id', total: 2 }],
  top_tipos: [{ etiqueta: 'TypeError', total: 2 }],
};

function detalle(resuelto: boolean): ErrorAppDetalle {
  return {
    ...GRUPO,
    resuelto,
    resuelto_en: resuelto ? '2026-06-10T16:00:00Z' : null,
    traza: 'TypeError: Fallo simulado\n    at Prueba.tsx:10:5',
    request_id: null,
    metodo: null,
    usuario_id: 'usr-demo-001',
    usuario_nombre: 'Médico Demo',
    rol: 'admin',
    user_agent: 'DemoBrowser/1.0',
    version_app: '0.1.0',
    contexto: { accion: 'render', caso_id: 'caso-1' },
    ultimas_ocurrencias: [
      {
        id: 1,
        ocurrido_en: GRUPO.ultima_en,
        mensaje: GRUPO.mensaje,
        tipo: GRUPO.tipo,
        ruta: GRUPO.ruta,
        metodo: null,
        request_id: null,
        usuario_id: 'usr-demo-001',
        usuario_nombre: 'Médico Demo',
        rol: 'admin',
        resuelto,
        severidad: 'error',
        componente: 'ui',
        codigo_http: null,
        codigo_error: 'render_error',
      },
    ],
  };
}

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function peticion(recurso: RequestInfo | URL): { url: URL; method: string; cuerpo?: string } {
  if (recurso instanceof Request) {
    return { url: new URL(recurso.url), method: recurso.method };
  }
  return { url: new URL(String(recurso), 'http://local'), method: 'GET' };
}

let fetchMock: Mock<typeof fetch>;
let resuelto = false;
let fallarLista = false;

beforeEach(() => {
  resuelto = false;
  fallarLista = false;
  fetchMock = vi.fn<typeof fetch>().mockImplementation((recurso) => {
    const { url, method } = peticion(recurso);
    if (url.pathname.endsWith('/observabilidad/errores/estadisticas') && method === 'GET') {
      return Promise.resolve(responder(ESTADISTICAS));
    }
    if (url.pathname.endsWith('/observabilidad/errores') && method === 'GET') {
      if (fallarLista) return Promise.resolve(responder({ detail: 'error' }, 500));
      const origen = url.searchParams.get('origen');
      const estado = url.searchParams.get('resuelto');
      const severidad = url.searchParams.get('severidad');
      const busqueda = url.searchParams.get('q');
      const items = (origen && origen !== 'frontend' ? [] : [{ ...GRUPO, resuelto }]).filter(
        (item) => {
          if (estado === 'true' && !item.resuelto) return false;
          if (estado === 'false' && item.resuelto) return false;
          if (severidad && item.severidad !== severidad) return false;
          if (busqueda && !item.mensaje.toLowerCase().includes(busqueda.toLowerCase())) {
            return false;
          }
          return true;
        },
      );
      const listado: ErrorAppLista = { total: items.length, items };
      return Promise.resolve(responder(listado));
    }
    if (url.pathname.endsWith(`/observabilidad/errores/${HUELLA}/resolver`)) {
      resuelto = true;
      return Promise.resolve(responder({ huella: HUELLA, resueltos: 2 }));
    }
    if (url.pathname.endsWith(`/observabilidad/errores/${HUELLA}`)) {
      return Promise.resolve(responder(detalle(resuelto)));
    }
    return Promise.resolve(responder({ detail: 'no encontrado' }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('página de administración de errores', () => {
  it('muestra los errores agrupados y permite filtrar por origen', async () => {
    render(<ErroresAppPage />);

    const tabla = await screen.findByRole('table', { name: 'Errores de la aplicación' });
    expect(within(tabla).getByText('Fallo simulado en la prueba')).toBeInTheDocument();
    expect(within(tabla).getByText('Frontend')).toBeInTheDocument();
    expect(within(tabla).getByText('Pendiente')).toBeInTheDocument();

    await userEvent.setup().selectOptions(screen.getByLabelText('Origen'), 'backend');

    await waitFor(() => {
      const llamadas = fetchMock.mock.calls
        .map(([recurso]) => peticion(recurso).url)
        .filter((url) => url.pathname.endsWith('/observabilidad/errores'));
      expect(llamadas.some((url) => url.searchParams.get('origen') === 'backend')).toBe(true);
    });
    expect(await screen.findByText('Sin coincidencias')).toBeInTheDocument();
  });

  it('abre el detalle, muestra la traza y marca el error como resuelto', async () => {
    render(<ErroresAppPage />);

    await screen.findByRole('table', { name: 'Errores de la aplicación' });
    await userEvent.setup().click(screen.getByRole('button', { name: /Ver detalle de/ }));

    const panel = await screen.findByRole('dialog', { name: /Detalle de TypeError/ });
    expect(within(panel).getByText('Traza')).toBeInTheDocument();
    expect(within(panel).getByText(/at Prueba\.tsx/)).toBeInTheDocument();

    await userEvent
      .setup()
      .click(within(panel).getByRole('button', { name: 'Marcar como resuelto' }));

    expect(await within(panel).findByText('Error resuelto')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([recurso]) =>
        peticion(recurso).url.pathname.endsWith(`/observabilidad/errores/${HUELLA}/resolver`),
      ),
    ).toBe(true);
  });

  it('muestra el error de carga con opción de reintentar', async () => {
    fallarLista = true;
    render(<ErroresAppPage />);

    expect(await screen.findByText('No se pudieron cargar los errores')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('muestra estadísticas, filtra por severidad y búsqueda y enseña el contexto', async () => {
    render(<ErroresAppPage />);

    expect(await screen.findByText('Grupos pendientes')).toBeInTheDocument();
    expect(screen.getByText('Ocurrencias 24 h')).toBeInTheDocument();
    expect(await screen.findByText('Rutas con más ocurrencias (7 días)')).toBeInTheDocument();

    await userEvent.setup().selectOptions(screen.getByLabelText('Severidad'), 'error');
    await waitFor(() => {
      const llamadas = fetchMock.mock.calls
        .map(([recurso]) => peticion(recurso).url)
        .filter((url) => url.pathname.endsWith('/observabilidad/errores'));
      expect(llamadas.some((url) => url.searchParams.get('severidad') === 'error')).toBe(true);
    });

    await userEvent.setup().type(screen.getByLabelText('Buscar'), 'Fallo simulado');
    await waitFor(() => {
      const llamadas = fetchMock.mock.calls
        .map(([recurso]) => peticion(recurso).url)
        .filter((url) => url.pathname.endsWith('/observabilidad/errores'));
      expect(llamadas.some((url) => url.searchParams.get('q') === 'Fallo simulado')).toBe(true);
    });

    await userEvent.setup().click(screen.getByRole('button', { name: /Ver detalle de/ }));
    const panel = await screen.findByRole('dialog', { name: /Detalle de TypeError/ });
    expect(within(panel).getByText('Componente')).toBeInTheDocument();
    expect(within(panel).getByText('Código de error')).toBeInTheDocument();
    expect(within(panel).getByText('Médico Demo')).toBeInTheDocument();
    expect(within(panel).getByText('Contexto')).toBeInTheDocument();
    expect(within(panel).getByText(/caso-1/)).toBeInTheDocument();
  });
});
