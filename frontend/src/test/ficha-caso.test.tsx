import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoFicha, Ficha, VersionFicha } from '../api/fichas';
import {
  actualizarFicha,
  cerrarFicha,
  obtenerEstadoFicha,
  obtenerHistorialFicha,
  reabrirFicha,
} from '../api/fichas';
import { FichaCasoPanel } from '../pages/medico/FichaCasoPanel';

vi.mock('../api/fichas', () => ({
  actualizarFicha: vi.fn(),
  cerrarFicha: vi.fn(),
  obtenerEstadoFicha: vi.fn(),
  obtenerHistorialFicha: vi.fn(),
  reabrirFicha: vi.fn(),
}));

const obtenerEstado = vi.mocked(obtenerEstadoFicha);
const obtenerHistorial = vi.mocked(obtenerHistorialFicha);
const cerrar = vi.mocked(cerrarFicha);
const reabrir = vi.mocked(reabrirFicha);
const guardar = vi.mocked(actualizarFicha);

const fichaDemo: Ficha = {
  caso_id: 'caso-1',
  tsh: '2.300',
  tsh_unidad: 'µUI/mL',
  tsh_fecha: null,
  t3: null,
  t3_unidad: null,
  t3_fecha: null,
  t4: null,
  t4_unidad: null,
  t4_fecha: null,
  tamano_nodulo_mm: '12.5',
  lateralidad: 'derecho',
  edad_anios: 46,
  sexo: 'femenino',
  antecedente_familiar_cancer_tiroideo: true,
  composicion_nodulo: 'mixto',
  ecogenicidad: 'hipoecoico',
  forma_nodulo: 'mas_ancha_que_alta',
  margenes_nodulo: 'lobulados',
  focos_ecogenicos: ['macrocalcificaciones'],
  tirads_puntaje: 7,
  tirads: 'TR4',
  bethesda: 'II',
  resultado_histopatologico: 'benigno',
  estado_malignidad: 'benigno',
  cie10: null,
  tipo_diagnostico: null,
  tipo_consulta: null,
};

const abierta: EstadoFicha = {
  caso_id: 'caso-1',
  registrada: true,
  version_actual: 2,
  cerrada_en: null,
  cerrada_por_id: null,
  cerrada_por_nombre: null,
  ficha: fichaDemo,
};
const cerrada: EstadoFicha = {
  caso_id: 'caso-1',
  registrada: true,
  version_actual: 2,
  cerrada_en: '2026-11-20T10:00:00Z',
  cerrada_por_id: 'usuario-1',
  cerrada_por_nombre: 'Equipo médico',
  ficha: fichaDemo,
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
  guardar.mockResolvedValue({ ok: true, estado: abierta });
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

    await waitFor(() => expect(cerrar).toHaveBeenCalledWith('caso-1', 2));
    expect(await screen.findByText('Cerrada')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Reabrir ficha' })).toBeInTheDocument();
  });

  it('distingue una ficha no registrada y no ofrece acciones de ciclo', async () => {
    estadoActual = { ...abierta, registrada: false, ficha: null };
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByText('Sin registrar', { selector: 'span' })).toBeInTheDocument();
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

    expect(
      await screen.findByText('Estado no disponible', { selector: 'span' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar ficha' })).not.toBeInTheDocument();
  });

  it('advierte que el puntaje TI-RADS está pendiente de validación clínica', async () => {
    obtenerHistorial.mockResolvedValueOnce([
      {
        version: 4,
        creado_en: '2026-11-22T10:00:00Z',
        autor_id: 'usuario-1',
        autor_nombre: 'Equipo médico',
        campos_cambiados: ['tirads_puntaje'],
        antes: { tirads_puntaje: '5' },
        despues: { tirads_puntaje: '7' },
      },
    ]);
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.click(await screen.findByRole('button', { name: 'Ver cambios' }));
    const dialogo = screen.getByRole('dialog', { name: 'Versión 4' });
    expect(within(dialogo).getByText('Puntaje calculado')).toBeInTheDocument();
    expect(
      within(dialogo).getByText(/pendiente de validación clínica \(P03-B19\)/i),
    ).toBeInTheDocument();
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

    await waitFor(() => expect(reabrir).toHaveBeenCalledWith('caso-1', 2));
    expect(await screen.findByRole('button', { name: 'Cerrar ficha' })).toBeInTheDocument();
  });

  it('muestra las variables guardadas y los derivados en solo lectura', async () => {
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByLabelText('Sexo')).toHaveValue('femenino');
    expect(screen.getByText('Edad al registrar el caso')).toBeInTheDocument();
    expect(screen.getByText('46 años')).toBeInTheDocument();
    expect(screen.getByLabelText('Puntaje calculado')).toHaveValue('7');
    expect(screen.getByLabelText('Macrocalcificaciones')).toBeChecked();
    expect(screen.getByLabelText('Focos puntiformes')).not.toBeChecked();
  });

  it('guarda solo los campos que cambiaron', async () => {
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.selectOptions(await screen.findByLabelText('Sexo'), 'masculino');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(guardar).toHaveBeenCalledWith('caso-1', { sexo: 'masculino' }, 2));
    expect(await screen.findByText('Ficha guardada. Versión 2.')).toBeInTheDocument();
  });

  it('muestra el error del servidor y conserva lo escrito', async () => {
    guardar.mockResolvedValueOnce({
      ok: false,
      status: 422,
      mensaje: 'estado de malignidad: se requiere Bethesda V o VI o histopatología maligna.',
    });
    const user = userEvent.setup();
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    await user.selectOptions(
      await screen.findByLabelText('Estado de malignidad del nódulo'),
      'maligno',
    );
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText(/se requiere Bethesda V o VI/)).toBeInTheDocument();
    expect(screen.getByLabelText('Estado de malignidad del nódulo')).toHaveValue('maligno');
  });

  it('deshabilita la edición cuando la ficha está cerrada', async () => {
    estadoActual = cerrada;
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByText(/La ficha está cerrada/)).toBeInTheDocument();
    expect(screen.getByLabelText('Sexo')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('deshabilita guardar cuando no hay cambios', async () => {
    render(<FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />);

    expect(await screen.findByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(guardar).not.toHaveBeenCalled();
  });
});
