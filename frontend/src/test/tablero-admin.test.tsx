import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { obtenerTablero, type TableroAdministrador } from '../api/tablero';
import { TableroPage } from '../pages/admin/TableroPage';

vi.mock('../api/tablero', () => ({ obtenerTablero: vi.fn() }));
const obtener = vi.mocked(obtenerTablero);
const datos: TableroAdministrador = {
  total_eventos: 2,
  volumen: { pacientes: 3, casos: 2, imagenes: 4, inferencias: 1, usuarios: 5 },
  actividad: [{ accion: 'AUTH.SESSION_START', total: 2, ultima: '2026-11-25T10:00:00Z' }],
  actividad_modulo: [{ modulo: 'AUTH', total: 2 }],
  actividad_diaria: [{ fecha: '2026-11-25', total: 2 }],
  servicios: [
    { nombre: 'base_datos', estado: 'ok' },
    { nombre: 'servicio_ia', estado: 'degradado' },
    { nombre: 'almacenamiento', estado: 'ok' },
  ],
};

function renderTablero() {
  return render(
    <MemoryRouter>
      <TableroPage />
    </MemoryRouter>,
  );
}

afterEach(() => vi.clearAllMocks());

describe('tablero del administrador', () => {
  it('muestra volumen, actividad y servicios reales', async () => {
    obtener.mockResolvedValue(datos);
    renderTablero();

    expect(screen.getByText('Cargando el tablero')).toBeInTheDocument();
    expect(await screen.findByText('Sesión iniciada')).toBeInTheDocument();
    expect(screen.queryByText('AUTH.SESSION_START')).toBeNull();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Servicio de IA')).toBeInTheDocument();
    expect(screen.getByText('Degradado')).toBeInTheDocument();
  });

  it('actualiza manualmente y deshabilita el botón durante la solicitud', async () => {
    let resolver: (valor: TableroAdministrador) => void = () => undefined;
    const pendiente = new Promise<TableroAdministrador>((resolve) => {
      resolver = resolve;
    });
    obtener.mockResolvedValueOnce(datos).mockReturnValueOnce(pendiente);
    renderTablero();
    await screen.findByText('Sesión iniciada');

    const actualizar = screen.getByRole('button', { name: 'Actualizar' });
    fireEvent.click(actualizar);

    await waitFor(() => expect(obtener).toHaveBeenCalledTimes(2));
    expect(actualizar).toBeDisabled();
    resolver(datos);
    await waitFor(() => expect(actualizar).toBeEnabled());
    expect(screen.getByText('Sesión iniciada')).toBeInTheDocument();
  });

  it('muestra el estado del servicio caído y conserva el código desconocido', async () => {
    obtener.mockResolvedValue({
      ...datos,
      actividad: [{ accion: 'ACCION.DESCONOCIDA', total: 1, ultima: '2026-11-25T10:00:00Z' }],
      servicios: [{ nombre: 'base_datos', estado: 'caido' }],
    });
    renderTablero();

    expect(await screen.findByText('Base de datos')).toBeInTheDocument();
    expect(screen.getByText('Caído')).toBeInTheDocument();
    expect(screen.getByText('Acción no reconocida')).toBeInTheDocument();
  });

  it('identifica los datos previos cuando falla una actualización', async () => {
    obtener.mockResolvedValueOnce(datos).mockRejectedValueOnce(new Error('fallo de red'));
    renderTablero();
    await screen.findByText('Sesión iniciada');

    fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));

    expect(
      await screen.findByText(
        'No se pudo actualizar. Se muestran los datos de la última carga satisfactoria.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Sesión iniciada')).toBeInTheDocument();
  });

  it('no muestra aviso cuando todos los servicios están operativos', async () => {
    obtener.mockResolvedValue({
      ...datos,
      servicios: datos.servicios.map((servicio) => ({ ...servicio, estado: 'ok' as const })),
    });
    renderTablero();

    expect(await screen.findByText('3 de 3 operativos')).toBeInTheDocument();
    expect(screen.queryByText('Servicio caído')).not.toBeInTheDocument();
    expect(screen.queryByText('Servicio degradado')).not.toBeInTheDocument();
  });

  it('muestra el mensaje cuando no hay servicios', async () => {
    obtener.mockResolvedValue({ ...datos, servicios: [] });
    renderTablero();

    expect(
      await screen.findByText('No hay información de servicios disponible.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Servicio caído')).not.toBeInTheDocument();
  });

  it('muestra el estado vacío de actividad', async () => {
    obtener.mockResolvedValue({ ...datos, actividad: [] });
    renderTablero();

    expect(
      await screen.findByText('No hay actividad registrada en los últimos siete días.'),
    ).toBeInTheDocument();
  });

  it('trata una fecha inválida sin lanzar excepciones', async () => {
    obtener.mockResolvedValue({
      ...datos,
      actividad: [{ accion: 'AUTH.SESSION_START', total: 1, ultima: 'no-es-una-fecha' }],
    });
    renderTablero();

    expect(await screen.findByText('Sin actividad registrada en el período')).toBeInTheDocument();
  });

  it('mapea las solicitudes de derechos sin traducir códigos desconocidos', async () => {
    obtener.mockResolvedValue({
      ...datos,
      actividad: [
        {
          accion: 'ADMIN.RIGHTS_REQUEST_READ',
          total: 1,
          ultima: '2026-11-25T10:00:00Z',
        },
        {
          accion: 'ADMIN.RIGHTS_REQUEST_CREATE',
          total: 2,
          ultima: '2026-11-25T10:00:00Z',
        },
        {
          accion: 'ADMIN.RIGHTS_REQUEST_UPDATE',
          total: 3,
          ultima: '2026-11-25T10:00:00Z',
        },
      ],
    });
    renderTablero();

    expect(await screen.findByText('Consultó una solicitud de derechos')).toBeInTheDocument();
    expect(screen.getByText('Registró una solicitud de derechos')).toBeInTheDocument();
    expect(screen.getByText('Actualizó una solicitud de derechos')).toBeInTheDocument();
    expect(screen.queryByText('ADMIN.RIGHTS_REQUEST_READ')).toBeNull();
  });

  it('enlaza a la auditoría autorizada', async () => {
    obtener.mockResolvedValue(datos);
    renderTablero();

    const enlace = await screen.findByRole('link', { name: 'Ver auditoría' });
    expect(enlace.getAttribute('href')).toContain('/administrador/auditoria?');
  });

  it('permite reintentar cuando falla la carga inicial', async () => {
    obtener.mockRejectedValueOnce(new Error('fallo')).mockResolvedValueOnce(datos);
    renderTablero();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(obtener).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Sesión iniciada')).toBeInTheDocument();
  });

  it('mantiene identificado el período anterior si falla el nuevo filtro', async () => {
    obtener.mockResolvedValueOnce(datos).mockRejectedValueOnce(new Error('fallo'));
    renderTablero();
    await screen.findByText('Sesión iniciada');
    fireEvent.click(screen.getByRole('button', { name: '30 d' }));
    await screen.findByRole('alert');
    expect(
      screen.getByText('Se muestran los últimos 7 días de la carga anterior.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/7 días · 2 eventos/)).toBeInTheDocument();
    expect(
      screen.getByText('Último estado conocido; pendiente de actualización.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver auditoría' })).toHaveAttribute(
      'href',
      '/administrador/auditoria?desde=2026-11-25&hasta=2026-11-25',
    );
  });

  it('ignora una respuesta anterior que llega después de la selección más reciente', async () => {
    let resolver: (valor: TableroAdministrador) => void = () => undefined;
    const antigua = new Promise<TableroAdministrador>((resolve) => {
      resolver = resolve;
    });
    obtener
      .mockResolvedValueOnce(datos)
      .mockReturnValueOnce(antigua)
      .mockResolvedValueOnce({ ...datos, total_eventos: 90 });
    renderTablero();
    await screen.findByText('Sesión iniciada');
    fireEvent.click(screen.getByRole('button', { name: '30 d' }));
    await waitFor(() => expect(obtener).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: '90 d' }));
    await screen.findByText(/90 días · 90 eventos/);
    await act(async () => resolver({ ...datos, total_eventos: 30 }));
    expect(screen.getByText(/90 días · 90 eventos/)).toBeInTheDocument();
    expect(screen.queryByText(/30 días · 30 eventos/)).not.toBeInTheDocument();
  });
});
