import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ErrorTablero,
  obtenerActividad,
  obtenerTablero,
  type ActividadTablero,
  type TableroAdministrador,
} from '../api/tablero';
import { respuestaActividad, respuestaGlobal } from '../mocks/tablero';
import { TableroPage } from '../pages/admin/TableroPage';

vi.mock('../api/tablero', async (importar) => ({
  ...(await importar()),
  obtenerTablero: vi.fn(),
  obtenerActividad: vi.fn(),
}));
const sesion = { renovarSesion: vi.fn() };
vi.mock('../session/SessionContext', () => ({ useSession: () => sesion }));
// ECharts necesita canvas; la tabla equivalente cubre los datos.
vi.mock('../design-system/components/charts/EChart', async (importar) => ({
  ...(await importar()),
  EChart: () => <div data-testid="grafico" />,
}));

const obtener = vi.mocked(obtenerTablero);
const obtenerAct = vi.mocked(obtenerActividad);

function renderTablero() {
  return render(
    <MemoryRouter>
      <TableroPage />
    </MemoryRouter>,
  );
}

function diferido<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((resolve, reject) => {
    resolver = resolve;
    rechazar = reject;
  });
  return { promesa, resolver, rechazar };
}

beforeEach(() => {
  obtener.mockResolvedValue(respuestaGlobal(7, 'ok'));
  obtenerAct.mockImplementation(async (dias) => respuestaActividad(dias, 'ok'));
});
afterEach(() => vi.clearAllMocks());

describe('tablero del administrador', () => {
  it('muestra totales institucionales, servicios y actividad del mismo universo', async () => {
    renderTablero();
    expect(await screen.findByRole('heading', { name: 'Tablero', level: 1 })).toBeInTheDocument();
    const totales = screen.getByRole('region', { name: 'Totales institucionales' });
    expect(within(totales).getByText('1.284')).toBeInTheDocument();
    expect(within(totales).getByText('3.421')).toBeInTheDocument();
    expect(screen.getByText('Base de datos')).toBeInTheDocument();
    expect(screen.getByText('Servicio de IA')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Actividad de auditoría' })).toBeInTheDocument();
  });

  it('no muestra los textos descartados del diseño anterior', async () => {
    renderTablero();
    await screen.findByRole('heading', { name: 'Totales institucionales' });
    for (const texto of [
      'Último evento del ranking',
      'Eventos agrupados por acción',
      'Eventos del período agrupados por el módulo que los originó',
      'Resumen administrativo',
    ]) {
      expect(screen.queryByText(texto)).not.toBeInTheDocument();
    }
  });

  it('cambiar de período solo pide actividad y no recalcula totales ni servicios', async () => {
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad de auditoría' });
    fireEvent.click(screen.getByRole('button', { name: '30 días' }));
    await waitFor(() => expect(obtenerAct).toHaveBeenCalledWith(30, null, expect.anything()));
    expect(obtener).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '30 días' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
  });

  it('conserva el período previo identificado mientras carga el nuevo y cuando falla', async () => {
    const pendiente = diferido<ActividadTablero>();
    obtenerAct.mockReturnValueOnce(pendiente.promesa);
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad de auditoría' });
    fireEvent.click(screen.getByRole('button', { name: '90 días' }));
    expect(
      await screen.findAllByText('Cargando actividad de 90 días. Se muestran datos de 7 días.'),
    ).not.toHaveLength(0);
    await act(async () => pendiente.rechazar(new ErrorTablero('servidor')));
    expect(
      await screen.findByText(
        'No pudimos cargar la actividad de 90 días. Se mantienen los datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '90 días' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() =>
      expect(
        screen.queryByText(/No pudimos cargar la actividad de 90 días/),
      ).not.toBeInTheDocument(),
    );
  });

  it('ignora una respuesta anterior que llega después de la selección más reciente', async () => {
    const lenta = diferido<ActividadTablero>();
    obtenerAct.mockReturnValueOnce(lenta.promesa);
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad de auditoría' });
    fireEvent.click(screen.getByRole('button', { name: '30 días' }));
    fireEvent.click(screen.getByRole('button', { name: '90 días' }));
    await waitFor(() => expect(obtenerAct).toHaveBeenCalledWith(90, null, expect.anything()));
    await act(async () => lenta.resolver(respuestaActividad(30, 'ok')));
    expect(screen.getByRole('button', { name: '90 días' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/Se muestran datos de 7 días/)).not.toBeInTheDocument();
  });

  it('muestra los servicios degradados y caídos sin ocultar los operativos', async () => {
    obtener.mockResolvedValue(respuestaGlobal(7, 'degradado'));
    renderTablero();
    expect(await screen.findByText('Degradado')).toBeInTheDocument();
    expect(screen.getByText('No disponible')).toBeInTheDocument();
    expect(screen.getByText('Operativo')).toBeInTheDocument();
  });

  it('no inventa salud cuando no hay información de servicios', async () => {
    obtener.mockResolvedValue(respuestaGlobal(7, 'saludDesconocida'));
    renderTablero();
    expect(await screen.findByText('No hay información de los servicios.')).toBeInTheDocument();
    expect(screen.queryByText('Operativo')).not.toBeInTheDocument();
  });

  it('muestra el estado vacío de actividad con totales en cero', async () => {
    obtener.mockResolvedValue(respuestaGlobal(7, 'vacio'));
    renderTablero();
    expect(
      await screen.findByText('No hay actividad registrada en este período.'),
    ).toBeInTheDocument();
  });

  it('muestra la etiqueta nominal y conserva el código de un módulo desconocido', async () => {
    obtener.mockResolvedValue(respuestaGlobal(7, 'desconocido'));
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad por módulo' });
    expect(screen.getAllByText('NUEVO').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Acción no reconocida').length).toBeGreaterThan(0);
  });

  it('enlaza a la auditoría con el rango civil del período', async () => {
    renderTablero();
    const enlace = await screen.findByRole('link', { name: 'Ver auditoría' });
    expect(enlace.getAttribute('href')).toContain('2026-12-09');
    expect(enlace.getAttribute('href')).toContain('2026-12-15');
  });

  it('permite reintentar cuando falla la carga inicial', async () => {
    obtener.mockRejectedValueOnce(new ErrorTablero('servidor'));
    renderTablero();
    expect(await screen.findByText('No pudimos cargar el tablero')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByRole('heading', { name: 'Totales institucionales' }),
    ).toBeInTheDocument();
  });

  it('conserva los datos previos e identifica el fallo cuando falla una actualización', async () => {
    renderTablero();
    await screen.findByRole('heading', { name: 'Totales institucionales' });
    obtener.mockRejectedValueOnce(new ErrorTablero('red'));
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(
      await screen.findByText(
        'No pudimos actualizar el tablero. Se muestran los datos de la última actualización.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('1.284')).toBeInTheDocument();
  });

  it('deshabilita Actualizar durante la solicitud', async () => {
    renderTablero();
    await screen.findByRole('heading', { name: 'Totales institucionales' });
    const pendiente = diferido<TableroAdministrador>();
    obtener.mockReturnValueOnce(pendiente.promesa);
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(await screen.findByRole('button', { name: 'Actualizando…' })).toBeDisabled();
    await act(async () => pendiente.resolver(respuestaGlobal(7, 'ok')));
    expect(await screen.findByRole('button', { name: 'Actualizar' })).toBeEnabled();
  });

  it('retira las cifras al perder el permiso', async () => {
    renderTablero();
    await screen.findByRole('heading', { name: 'Totales institucionales' });
    obtener.mockRejectedValueOnce(new ErrorTablero('permiso'));
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(
      await screen.findByText('No tienes permiso para consultar el tablero.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('1.284')).not.toBeInTheDocument();
  });
});
