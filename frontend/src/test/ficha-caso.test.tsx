import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoFicha, VersionFicha } from '../api/fichas';
import {
  cerrarFicha,
  obtenerEstadoFicha,
  obtenerHistorialFicha,
  reabrirFicha,
} from '../api/fichas';
import { FichaCasoPanel } from '../pages/medico/FichaCasoPanel';

vi.mock('../api/fichas', () => ({
  cerrarFicha: vi.fn(),
  obtenerEstadoFicha: vi.fn(),
  obtenerHistorialFicha: vi.fn(),
  reabrirFicha: vi.fn(),
}));

const obtenerEstado = vi.mocked(obtenerEstadoFicha);
const obtenerHistorial = vi.mocked(obtenerHistorialFicha);
const cerrar = vi.mocked(cerrarFicha);
const reabrir = vi.mocked(reabrirFicha);

const abierta: EstadoFicha = {
  caso_id: 'caso-1',
  registrada: true,
  cerrada_en: null,
  cerrada_por_id: null,
  cerrada_por_nombre: null,
};
const cerrada: EstadoFicha = {
  caso_id: 'caso-1',
  registrada: true,
  cerrada_en: '2026-11-20T10:00:00Z',
  cerrada_por_id: 'usuario-1',
  cerrada_por_nombre: 'Equipo médico',
};
const versiones: VersionFicha[] = [
  {
    version: 2,
    creado_en: '2026-11-20T10:00:00Z',
    autor_id: 'usuario-1',
    autor_nombre: 'Equipo médico',
    campos_cambiados: ['tirads'],
    antes: { tirads: 'TR3' },
    despues: { tirads: 'TR4' },
  },
];

let estadoActual = abierta;

afterEach(() => vi.clearAllMocks());

beforeEach(() => {
  estadoActual = abierta;
  obtenerEstado.mockImplementation(async () => estadoActual);
  obtenerHistorial.mockResolvedValue(versiones);
  cerrar.mockImplementation(async () => {
    estadoActual = cerrada;
    return cerrada;
  });
  reabrir.mockImplementation(async () => {
    estadoActual = abierta;
    return abierta;
  });
});

describe('panel de ficha del caso', () => {
  it('muestra autoría y valores anteriores y posteriores', async () => {
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByText('Equipo médico')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver cambios' }));
    const dialogo = screen.getByRole('dialog', { name: 'Versión 2' });
    expect(within(dialogo).getByText('TR3')).toBeInTheDocument();
    expect(within(dialogo).getByText('TR4')).toBeInTheDocument();
    expect(obtenerHistorial).toHaveBeenCalledWith('caso-1');
  });

  it('confirma el cierre antes de solicitarlo y refresca el estado', async () => {
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.click(await screen.findByRole('button', { name: 'Cerrar ficha' }));
    expect(screen.getByRole('dialog', { name: 'Cerrar ficha clínica' })).toBeInTheDocument();
    expect(cerrar).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }));

    await waitFor(() => expect(cerrar).toHaveBeenCalledWith('caso-1'));
    expect(await screen.findByText('Cerrada')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Reabrir ficha' })).toBeInTheDocument();
  });

  it('distingue una ficha no registrada y no ofrece acciones de ciclo', async () => {
    estadoActual = { ...abierta, registrada: false };
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByText('No registrada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar ficha' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reabrir ficha' })).not.toBeInTheDocument();
  });

  it('mantiene el diálogo y muestra el error si el cierre falla', async () => {
    cerrar.mockRejectedValueOnce(new Error('fallo'));
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.click(await screen.findByRole('button', { name: 'Cerrar ficha' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar cierre' }));

    expect(await screen.findByText('No se pudo cerrar la ficha clínica.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Cerrar ficha clínica' })).toBeInTheDocument();
  });

  it('muestra el estado no disponible y no permite operar si falla la consulta', async () => {
    obtenerEstado.mockRejectedValueOnce(new Error('fallo'));
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByText('No disponible')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar ficha' })).not.toBeInTheDocument();
  });

  it('distingue null, vacío y ausente en el inspector', async () => {
    obtenerHistorial.mockResolvedValueOnce([
      {
        version: 3,
        creado_en: '2026-11-21T10:00:00Z',
        autor_id: null,
        autor_nombre: null,
        campos_cambiados: ['tsh', 't3', 't4'],
        antes: { tsh: null, t3: '' },
        despues: { tsh: '2.3', t3: '', t4: 'TR4' },
      },
    ]);
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByText('Autor no disponible')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver cambios' }));
    const dialogo = screen.getByRole('dialog', { name: 'Versión 3' });
    expect(within(dialogo).getByText('Sin valor')).toBeInTheDocument();
    expect(within(dialogo).getAllByText('Vacío').length).toBeGreaterThan(0);
    expect(within(dialogo).getByText('No incluido')).toBeInTheDocument();
  });

  it('muestra el vacío explícito del historial', async () => {
    obtenerHistorial.mockResolvedValueOnce([]);
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);
    expect(await screen.findByText('Sin versiones registradas')).toBeInTheDocument();
  });

  it('permite cancelar la confirmación sin cambiar el estado', async () => {
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.click(await screen.findByRole('button', { name: 'Cerrar ficha' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(cerrar).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirma la reapertura de una ficha cerrada', async () => {
    estadoActual = cerrada;
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.click(await screen.findByRole('button', { name: 'Reabrir ficha' }));
    expect(screen.getByRole('dialog', { name: 'Reabrir ficha clínica' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar reapertura' }));

    await waitFor(() => expect(reabrir).toHaveBeenCalledWith('caso-1'));
    expect(await screen.findByRole('button', { name: 'Cerrar ficha' })).toBeInTheDocument();
  });
});
