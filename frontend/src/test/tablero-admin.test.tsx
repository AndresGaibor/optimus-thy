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

function seccionActividad(): HTMLElement {
  const seccion = screen
    .getByRole('heading', { name: 'Actividad de auditoría' })
    .closest('section');
  if (!seccion) throw new Error('No se encontró la sección de actividad');
  return seccion;
}

function contenedorPaneles(): HTMLElement {
  const contenedor = seccionActividad().querySelector<HTMLElement>('[aria-busy]');
  if (!contenedor) throw new Error('No se encontró el contenedor estable de paneles');
  return contenedor;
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
    const reintento = diferido<ActividadTablero>();
    obtenerAct.mockReturnValueOnce(pendiente.promesa).mockReturnValueOnce(reintento.promesa);
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad de auditoría' });
    fireEvent.click(screen.getByRole('button', { name: '90 días' }));
    expect(
      await within(seccionActividad()).findByText(
        'Cargando actividad de 90 días. Se muestran datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'true');
    expect(contenedorPaneles().className).toContain('opacity-90');
    await act(async () => pendiente.rechazar(new ErrorTablero('servidor')));
    expect(
      await screen.findByText(
        'No pudimos cargar la actividad de 90 días. Se mantienen los datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'false');
    expect(contenedorPaneles().className).toContain('opacity-100');
    expect(screen.getByRole('button', { name: '90 días' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await within(seccionActividad()).findByText(
        'Cargando actividad de 90 días. Se muestran datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'true');
    await act(async () => reintento.resolver(respuestaActividad(90, 'ok')));
    await screen.findByRole('heading', { name: 'Eventos por semana' });
    expect(screen.queryByText(/No pudimos cargar la actividad de 90 días/)).not.toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('button', { name: '90 días' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('mantiene rango y vista diaria al resolver 90 aunque llegue 30 tarde', async () => {
    const treinta = diferido<ActividadTablero>();
    obtenerAct.mockReturnValueOnce(treinta.promesa);
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad de auditoría' });
    const seccion = seccionActividad();
    const medicion = within(seccion).getByText(
      'Cargando actividad de 90 días. Se muestran datos de 90 días.',
    );
    expect(medicion).toHaveAttribute('aria-hidden', 'true');

    const panelInicial = (await screen.findByRole('heading', { name: 'Eventos por día' })).closest(
      'section',
    );
    if (!panelInicial) throw new Error('No se encontró el primer panel');
    fireEvent.click(within(panelInicial).getByRole('button', { name: 'Tabla' }));
    expect(
      within(panelInicial).getByRole('table', { name: /Eventos por día/ }),
    ).toBeInTheDocument();

    const grupoPeriodo = screen.getByRole('group', { name: 'Período de actividad' });
    fireEvent.click(within(grupoPeriodo).getByRole('button', { name: '30 días' }));
    expect(
      await within(seccion).findByText(
        'Cargando actividad de 30 días. Se muestran datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'true');
    expect(seccion.querySelector('header')).toHaveTextContent('9–15 dic 2026');
    const enlaceAnterior = within(seccion).getByRole('link', { name: 'Ver auditoría' });
    expect(enlaceAnterior.getAttribute('href')).toContain('desde=2026-12-09');
    expect(enlaceAnterior.getAttribute('href')).toContain('hasta=2026-12-15');

    fireEvent.click(within(grupoPeriodo).getByRole('button', { name: '90 días' }));
    const panelFinal = (await screen.findByRole('heading', { name: 'Eventos por semana' })).closest(
      'section',
    );
    if (!panelFinal) throw new Error('No se encontró el panel de 90 días');
    await waitFor(() => expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'false'));
    expect(contenedorPaneles().className).toContain('opacity-100');
    expect(seccion.querySelector('header')).toHaveTextContent('17 sept – 15 dic 2026');
    const enlaceFinal = within(seccion).getByRole('link', { name: 'Ver auditoría' });
    expect(enlaceFinal.getAttribute('href')).toContain('desde=2026-09-17');
    expect(enlaceFinal.getAttribute('href')).toContain('hasta=2026-12-15');
    expect(within(panelFinal).getByRole('button', { name: 'Tabla' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const tablaDiaria = within(panelFinal).getByRole('table', { name: /Eventos por día/ });
    expect(within(tablaDiaria).getAllByRole('row')).toHaveLength(91);

    await act(async () => treinta.resolver(respuestaActividad(30, 'ok')));
    expect(screen.getByRole('heading', { name: 'Eventos por semana' })).toBeInTheDocument();
    expect(seccion.querySelector('header')).toHaveTextContent('17 sept – 15 dic 2026');
    expect(within(panelFinal).getByRole('table', { name: /Eventos por día/ })).toBeInTheDocument();
    expect(within(grupoPeriodo).getByRole('button', { pressed: true })).toHaveTextContent(
      '90 días',
    );
    for (const grupo of screen.getAllByRole('group')) {
      const botones = within(grupo).queryAllByRole('button');
      if (!botones.some((boton) => boton.hasAttribute('aria-pressed'))) continue;
      expect(within(grupo).getAllByRole('button', { pressed: true })).toHaveLength(1);
    }
  });

  it('vuelve a 7 días durante la espera y descarta la respuesta pendiente de 30', async () => {
    const treinta = diferido<ActividadTablero>();
    obtenerAct.mockReturnValueOnce(treinta.promesa);
    renderTablero();
    await screen.findByRole('heading', { name: 'Actividad de auditoría' });
    fireEvent.click(screen.getByRole('button', { name: '30 días' }));
    expect(
      await within(seccionActividad()).findByText(
        'Cargando actividad de 30 días. Se muestran datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(screen.getByRole('button', { name: '7 días' }));
    expect(
      within(seccionActividad()).queryByText(
        'Cargando actividad de 30 días. Se muestran datos de 7 días.',
      ),
    ).not.toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'false');
    expect(contenedorPaneles().className).toContain('opacity-100');
    expect(screen.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true');
    await act(async () => treinta.resolver(respuestaActividad(30, 'ok')));
    expect(screen.getByRole('heading', { name: 'Eventos por día' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7 días' })).toHaveAttribute('aria-pressed', 'true');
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

  it('conserva el estado vacío en el contenedor estable durante una espera', async () => {
    obtener.mockResolvedValue(respuestaGlobal(7, 'vacio'));
    const treinta = diferido<ActividadTablero>();
    obtenerAct.mockReturnValueOnce(treinta.promesa);
    renderTablero();
    await screen.findByText('No hay actividad registrada en este período.');
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'false');
    fireEvent.click(screen.getByRole('button', { name: '30 días' }));
    expect(
      await within(seccionActividad()).findByText(
        'Cargando actividad de 30 días. Se muestran datos de 7 días.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('No hay actividad registrada en este período.')).toBeInTheDocument();
    expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'true');
    expect(contenedorPaneles().className).toContain('opacity-90');
    await act(async () => treinta.resolver(respuestaActividad(30, 'vacio')));
    await waitFor(() => expect(contenedorPaneles()).toHaveAttribute('aria-busy', 'false'));
    expect(screen.getByText('No hay actividad registrada en este período.')).toBeInTheDocument();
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
