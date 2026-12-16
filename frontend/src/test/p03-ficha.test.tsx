import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { client } from '../api/client';
import type { EstadoFicha, Ficha, VersionFicha } from '../api/fichas';
import { actualizarFicha } from '../api/fichas';
import { FichaCasoPanel } from '../pages/medico/FichaCasoPanel';
import { FichaContextProvider, useFichaContext } from '../pages/medico/FichaContext';
import { GuardiaFicha } from '../pages/medico/GuardiaFicha';
import { fechaLocalHoy } from '../pages/medico/fichaFormulario';

vi.mock('../api/client', () => ({
  client: {
    GET: vi.fn(),
    PATCH: vi.fn(),
    POST: vi.fn(),
  },
}));

const get = vi.mocked(client.GET);
const patch = vi.mocked(client.PATCH);
const post = vi.mocked(client.POST);

const fichaBase: Ficha = {
  caso_id: 'caso-1',
  tsh: '2.300',
  tsh_unidad: 'µUI/mL',
  tsh_fecha: null,
  t3: '0',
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

const estadoBase: EstadoFicha = {
  caso_id: 'caso-1',
  registrada: true,
  version_actual: 2,
  cerrada_en: null,
  cerrada_por_id: null,
  cerrada_por_nombre: null,
  ficha: fichaBase,
};

const versiones: VersionFicha[] = [
  {
    version: 2,
    creado_en: '2026-11-20T10:00:00Z',
    autor_id: 'usuario-1',
    autor_nombre: 'Equipo médico',
    campos_cambiados: ['tsh'],
    antes: { tsh: '2.2' },
    despues: { tsh: '2.300' },
  },
];

function respuesta(data: unknown, status = 200) {
  return { data, error: undefined, response: { status } } as never;
}

function errorRespuesta(status: number, code: string, message: string) {
  return {
    data: undefined,
    error: { error: { code, message } },
    response: { status },
  } as never;
}

let estadoServidor = estadoBase;
let respuestasEstado: EstadoFicha[] = [];
let respuestasPatch: unknown[] = [];
let fallosHistorial = 0;
let llamadasHistorial = 0;
let cuerposPatch: Record<string, unknown>[] = [];

beforeEach(() => {
  estadoServidor = estadoBase;
  respuestasEstado = [];
  respuestasPatch = [];
  fallosHistorial = 0;
  llamadasHistorial = 0;
  cuerposPatch = [];

  get.mockImplementation(async (ruta) => {
    if (String(ruta).includes('/historial')) {
      llamadasHistorial += 1;
      if (fallosHistorial > 0 && llamadasHistorial > 1) {
        fallosHistorial -= 1;
        return errorRespuesta(500, 'internal_error', 'Error de historial');
      }
      return respuesta({ total: versiones.length, items: versiones });
    }
    return respuesta(respuestasEstado.shift() ?? estadoServidor);
  });
  patch.mockImplementation(async (_ruta, opciones) => {
    const cuerpo = (opciones as unknown as { body: Record<string, unknown> }).body;
    cuerposPatch.push(cuerpo);
    const resultado = respuestasPatch.shift();
    if (resultado) return resultado as never;
    const { version_esperada: _version, ...cambios } = cuerpo;
    void _version;
    estadoServidor = {
      ...estadoServidor,
      version_actual: (estadoServidor.version_actual ?? 0) + 1,
      ficha: { ...estadoServidor.ficha, ...cambios } as Ficha,
    };
    return respuesta(estadoServidor);
  });
  post.mockImplementation(async (ruta) => {
    estadoServidor = {
      ...estadoServidor,
      cerrada_en: String(ruta).includes('/cerrar') ? '2026-12-01T10:00:00Z' : null,
    };
    return respuesta(estadoServidor);
  });
});

afterEach(() => vi.clearAllMocks());

function IntegracionGuardia() {
  const ficha = useFichaContext();
  const [tab, setTab] = useState('Ficha');
  return (
    <>
      <GuardiaFicha />
      <output data-testid="tab-actual">{tab}</output>
      <output data-testid="borrador-tsh">{ficha.valores?.tsh ?? ''}</output>
      {tab === 'Ficha' ? (
        <FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />
      ) : (
        <button type="button" onClick={() => setTab('Ficha')}>
          Volver a ficha
        </button>
      )}
      <button type="button" onClick={() => ficha.solicitarNavegacion(() => setTab('Ecografías'))}>
        Ecografías
      </button>
    </>
  );
}

function AisladorPorCaso() {
  const [casoId, setCasoId] = useState('caso-1');
  return (
    <>
      <output data-testid="caso-actual">{casoId}</output>
      <button type="button" onClick={() => setCasoId('caso-2')}>
        Cambiar de caso
      </button>
      <FichaContextProvider casoId={casoId}>
        <FichaCasoPanel casoId={casoId} codigoCaso="CASO-0001" />
      </FichaContextProvider>
    </>
  );
}

function renderFicha(conGuardia = false) {
  return render(
    <MemoryRouter>
      <FichaContextProvider casoId="caso-1">
        {conGuardia ? (
          <IntegracionGuardia />
        ) : (
          <FichaCasoPanel casoId="caso-1" codigoCaso="CASO-0001" />
        )}
      </FichaContextProvider>
    </MemoryRouter>,
  );
}

describe('integridad de ficha clínica', () => {
  it('presenta estado único, guardar deshabilitado y el historial plegado', async () => {
    renderFicha();

    expect(await screen.findByRole('heading', { name: 'Ficha clínica' })).toBeInTheDocument();
    expect(screen.getByText('Abierta')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.getByText('Historial de versiones (1)')).toBeInTheDocument();
    expect(screen.getByText('Historial de versiones (1)').closest('details')).not.toHaveAttribute(
      'open',
    );
  });

  it('muestra edad como texto y laboratorio como matriz con cero, vacío y fecha local máxima', async () => {
    renderFicha();

    expect(await screen.findByText('46 años')).toBeInTheDocument();
    expect(screen.getByText('Edad al registrar el caso')).toBeInTheDocument();
    expect(screen.queryByLabelText('Edad al registrar el caso')).toBeNull();
    const tabla = screen.getByRole('table', { name: 'Laboratorio tiroideo' });
    expect(within(tabla).getByRole('columnheader', { name: 'Valor' })).toBeInTheDocument();
    expect(within(tabla).getByRole('columnheader', { name: 'Unidad' })).toBeInTheDocument();
    expect(within(tabla).getByRole('columnheader', { name: 'Fecha de toma' })).toBeInTheDocument();
    expect(screen.getByLabelText('Valor de T3')).toHaveValue(0);
    expect(screen.getByLabelText('Valor de T4')).toHaveValue(null);
    expect(screen.getByLabelText('Fecha de toma de TSH')).toHaveAttribute('max', fechaLocalHoy());
    expect(screen.getAllByText('Deja vacío si no se dispone del dato')).toHaveLength(1);
    expect(screen.getByLabelText('Unidad de T3')).toHaveValue('');
  });

  it('separa ninguno de ausencia y marca el puntaje pendiente sin cambiar categoría', async () => {
    estadoServidor = {
      ...estadoBase,
      ficha: { ...fichaBase, focos_ecogenicos: [] },
    };
    const user = userEvent.setup();
    renderFicha();

    const ninguno = await screen.findByLabelText('Ninguno');
    expect(ninguno).not.toBeChecked();
    await user.click(ninguno);
    expect(ninguno).toBeChecked();
    expect(screen.getByLabelText('Macrocalcificaciones')).not.toBeChecked();
    await user.click(screen.getByLabelText('Focos puntiformes'));
    expect(ninguno).not.toBeChecked();
    expect(screen.getByLabelText('Focos puntiformes')).toBeChecked();

    await user.selectOptions(screen.getByLabelText('Forma'), 'mas_alta_que_ancha');
    expect(screen.getByLabelText('Puntaje calculado')).toHaveValue(
      'Pendiente de recalcular al guardar',
    );
    expect(screen.getByLabelText('Categoría TI-RADS registrada')).toHaveValue('TR4');
  });

  it('detecta discrepancia de puntaje sin sobrescribir categoría registrada', async () => {
    renderFicha();

    expect(await screen.findByText(/La categoría registrada .* no coincide/)).toBeInTheDocument();
    expect(screen.getByText(/pendiente de validación clínica/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Categoría TI-RADS registrada')).toHaveValue('TR4');
    expect(screen.getByLabelText('Puntaje calculado')).toHaveValue('7');
  });

  it('mantiene TSH al cancelar la navegación y descarta solo al elegirlo', async () => {
    const user = userEvent.setup();
    renderFicha(true);

    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Ecografías' }));
    expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);

    await user.click(screen.getByRole('button', { name: 'Ecografías' }));
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    expect(screen.getByTestId('tab-actual')).toHaveTextContent('Ecografías');
    expect(screen.getByTestId('borrador-tsh')).toHaveTextContent('2.300');
    await user.click(screen.getByRole('button', { name: 'Volver a ficha' }));
    expect(await screen.findByLabelText('Valor de TSH')).toHaveValue(2.3);
  });

  it('no transfiere borradores entre casos distintos', async () => {
    const user = userEvent.setup();
    render(<AisladorPorCaso />);

    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Cambiar de caso' }));

    expect(await screen.findByTestId('caso-actual')).toHaveTextContent('caso-2');
    await waitFor(() => expect(screen.getByLabelText('Valor de TSH')).toHaveValue(2.3));
  });

  it('advierte en beforeunload mientras hay cambios sin guardar', async () => {
    const user = userEvent.setup();
    renderFicha(true);
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');

    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
  });

  it('solo ofrece guardar y continuar si los cambios son válidos y confirma PATCH antes de navegar', async () => {
    const user = userEvent.setup();
    renderFicha(true);
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Ecografías' }));
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }));

    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(cuerposPatch[0]).toEqual({ tsh: '3.5', version_esperada: 2 });
    expect(screen.getByTestId('tab-actual')).toHaveTextContent('Ecografías');
    expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull();
  });

  it('conserva el borrador y el error cuando PATCH falla', async () => {
    respuestasPatch.push(errorRespuesta(422, 'validation_error', 'TSH no válida'));
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('TSH no válida')).toBeInTheDocument();
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
  });

  it('distingue PATCH confirmado de historial fallido y reintenta solo GET', async () => {
    fallosHistorial = 1;
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(
      await screen.findByText('Cambios guardados. No pudimos actualizar el historial.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
    expect(patch).toHaveBeenCalledTimes(1);
    const historialAntes = llamadasHistorial;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(llamadasHistorial).toBe(historialAntes + 1));
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it('reconcilia PATCH incierto consultando estado sin repetir la mutación', async () => {
    respuestasPatch.push(errorRespuesta(500, 'internal_error', 'Respuesta incierta'));
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    respuestasEstado.push({
      ...estadoBase,
      version_actual: 3,
      ficha: { ...fichaBase, tsh: '3.5' },
    });
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText(/Ficha guardada/)).toBeInTheDocument();
    expect(patch).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
  });

  it('conserva el borrador y actualiza versión al recibir conflicto 409', async () => {
    respuestasPatch.push(
      errorRespuesta(409, 'version_conflict', 'La ficha cambió en otra sesión.'),
    );
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    respuestasEstado.push({
      ...estadoBase,
      version_actual: 3,
      ficha: { ...fichaBase, tsh: '4.1' },
    });
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText(/conflicto de versión/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    expect(cuerposPatch[0]).toEqual({ tsh: '3.5', version_esperada: 2 });
  });

  it('exige resolver el borrador antes de cerrar la ficha', async () => {
    const user = userEvent.setup();
    renderFicha();

    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Cerrar ficha' }));
    expect(screen.getByRole('dialog', { name: 'Cerrar ficha clínica' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar y cerrar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Descartar cambios y cerrar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
    expect(patch).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cerrar ficha' }));
    await user.click(screen.getByRole('button', { name: 'Guardar y cerrar' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Cerrada')).toBeInTheDocument();
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it('muestra error CIE-10 junto al campo y resumen enfocable', async () => {
    const user = userEvent.setup();
    renderFicha();
    const cie10 = await screen.findByLabelText('Código CIE-10');
    await user.type(cie10, 'no-codigo');

    expect(screen.getAllByText(/formato CIE-10 válido/i)).toHaveLength(2);
    const resumen = screen.getByRole('alert', { name: 'Hay campos por corregir' });
    expect(resumen).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('mantiene secciones plegables independientes sin perder borrador ni solicitar red', async () => {
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');

    const llamadasGet = get.mock.calls.length;
    const llamadasPatch = patch.mock.calls.length;
    const laboratorio = document.getElementById('ficha-laboratorio')!;
    const diagnostico = document.getElementById('ficha-diagnostico')!;
    expect(laboratorio).toHaveAttribute('open');
    expect(diagnostico).toHaveAttribute('open');

    await user.click(within(laboratorio).getByText('Laboratorio'));
    expect(laboratorio).not.toHaveAttribute('open');
    expect(diagnostico).toHaveAttribute('open');
    expect(screen.getByText('Hay cambios sin guardar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);

    await user.click(screen.getByRole('button', { name: 'Citología y diagnóstico' }));
    expect(diagnostico).toHaveAttribute('open');
    await user.click(within(diagnostico).getByText('Citología y diagnóstico'));
    expect(diagnostico).not.toHaveAttribute('open');
    await user.click(screen.getByRole('button', { name: 'Citología y diagnóstico' }));
    expect(diagnostico).toHaveAttribute('open');

    expect(get).toHaveBeenCalledTimes(llamadasGet);
    expect(patch).toHaveBeenCalledTimes(llamadasPatch);
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
  });

  it('abre la sección con error local y enfoca el primer campo inválido', async () => {
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    const laboratorio = document.getElementById('ficha-laboratorio')!;
    await user.click(within(laboratorio).getByText('Laboratorio'));
    expect(laboratorio).not.toHaveAttribute('open');

    fireEvent.change(tsh, { target: { value: '-1' } });

    await waitFor(() => expect(laboratorio).toHaveAttribute('open'));
    await waitFor(() => expect(document.activeElement).toBe(tsh));
    expect(screen.getAllByText(/ingresa un valor numérico/i).length).toBeGreaterThan(0);
  });

  it('abre la sección y enfoca el campo ante un error de validación del servidor', async () => {
    respuestasPatch.push(
      errorRespuesta(
        422,
        'validation_error',
        'estado de malignidad: se requiere Bethesda V o VI o histopatología maligna para maligno.',
      ),
    );
    const user = userEvent.setup();
    renderFicha();
    const select = await screen.findByLabelText('Estado de malignidad del nódulo');
    await user.selectOptions(select, 'maligno');
    const diagnostico = document.getElementById('ficha-diagnostico')!;
    await user.click(within(diagnostico).getByText('Citología y diagnóstico'));
    expect(diagnostico).not.toHaveAttribute('open');

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(diagnostico).toHaveAttribute('open'));
    await waitFor(() => expect(document.activeElement).toBe(select));
    expect(screen.getByText(/se requiere Bethesda V o VI/)).toBeInTheDocument();
  });

  it('reconcilia PATCH incierto con decimales normalizados y listas sin orden', async () => {
    respuestasPatch.push(errorRespuesta(500, 'internal_error', 'Respuesta incierta'));
    const user = userEvent.setup();
    renderFicha();
    respuestasEstado.push({
      ...estadoBase,
      version_actual: 3,
      ficha: {
        ...fichaBase,
        tsh: '3.500',
        focos_ecogenicos: ['puntiformes', 'macrocalcificaciones'],
      },
    });
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByLabelText('Focos puntiformes'));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText(/Ficha guardada/)).toBeInTheDocument();
    expect(patch).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
  });

  it('reconcilia PATCH incierto no aplicado actualizando baseline sin perder el borrador', async () => {
    respuestasPatch.push(errorRespuesta(500, 'internal_error', 'Respuesta incierta'));
    const user = userEvent.setup();
    renderFicha();
    respuestasEstado.push({
      ...estadoBase,
      version_actual: 3,
      ficha: { ...fichaBase, tsh: '2.500' },
    });
    const tsh = await screen.findByLabelText('Valor de TSH');
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(
      await screen.findByText(/No pudimos confirmar que los cambios se aplicaron/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
    expect(patch).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(2));
    expect(cuerposPatch[1]).toEqual({ tsh: '3.5', version_esperada: 3 });
  });

  it('no descarta el borrador ni cierra si el cierre devuelve conflicto de versión', async () => {
    post.mockResolvedValueOnce(
      errorRespuesta(409, 'version_conflict', 'La ficha cambió en otra sesión.'),
    );
    const user = userEvent.setup();
    renderFicha();
    const tsh = await screen.findByLabelText('Valor de TSH');
    respuestasEstado.push({
      ...estadoBase,
      version_actual: 3,
      ficha: { ...fichaBase, tsh: '4.100' },
    });
    await user.clear(tsh);
    await user.type(tsh, '3.5');
    await user.click(screen.getByRole('button', { name: 'Cerrar ficha' }));
    await user.click(screen.getByRole('button', { name: 'Descartar cambios y cerrar' }));

    expect(await screen.findByText(/La ficha cambió en otra sesión/i)).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/casos/{caso_id}/ficha/cerrar', {
      params: { path: { caso_id: 'caso-1' }, query: { version_esperada: 2 } },
    });
    expect(screen.getByRole('dialog', { name: 'Cerrar ficha clínica' })).toBeInTheDocument();
    expect(screen.getByLabelText('Valor de TSH')).toHaveValue(3.5);
  });

  it('envía version_esperada y conserva status y mensaje de error de la API', async () => {
    patch.mockResolvedValueOnce(errorRespuesta(409, 'version_conflict', 'Versión obsoleta'));

    const resultado = await actualizarFicha('caso-1', { tsh: '3.5' }, 8);

    expect(patch).toHaveBeenCalledWith('/casos/{caso_id}/ficha', {
      params: { path: { caso_id: 'caso-1' } },
      body: { tsh: '3.5', version_esperada: 8 },
    });
    expect(resultado).toEqual({
      ok: false,
      status: 409,
      mensaje: 'Versión obsoleta',
      codigo: 'version_conflict',
    });
  });
});
