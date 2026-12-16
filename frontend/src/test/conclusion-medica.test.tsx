import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DecisionRegistrada } from '../api/decisiones';
import type { Inferencia } from '../api/resultados';
import { imagenesDemo } from '../mocks/medicos';
import { ConclusionMedica } from '../pages/medico/ConclusionMedica';
import { etiquetaRol } from '../pages/medico/conclusion/compartidos';
import { ResultadoInferencia } from '../pages/medico/ResultadoInferencia';
import { ResultadoConclusion } from '../pages/medico/resultados/ResultadoConclusion';

const sesionPrueba = vi.hoisted(() => ({ permisos: null as string[] | null }));
vi.mock('../session/SessionContext', () => ({
  useSesionOpcional: () =>
    sesionPrueba.permisos === null
      ? null
      : { permisos: sesionPrueba.permisos, usuario: { id: 'usuario-prueba' } },
}));

function panelConclusion() {
  return screen.getByRole('region', {
    name: /^(Redactar conclusión|Revisa tu conclusión|Consultando la conclusión|Conclusión registrada)$/,
  });
}

function esperarPanelConclusion() {
  return screen.findByRole('region', {
    name: /^(Redactar conclusión|Revisa tu conclusión|Consultando la conclusión|Conclusión registrada)$/,
  });
}

function sinPanelConclusion() {
  return screen.queryByRole('region', {
    name: /^(Redactar conclusión|Revisa tu conclusión|Conclusión registrada)$/,
  });
}

const INFERENCIA = {
  id: 'inferencia-1',
  caso_id: 'caso-1',
  resultado: 'maligno',
  confianza: 0.87,
  creado_en: '2026-06-10T14:30:00Z',
  modelo: { nombre: 'Swin', version: '1.0' },
};

const INFERENCIA_COMPLETA: Inferencia = {
  ...INFERENCIA,
  imagen_id: 'imagen-1',
  modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
  revisada: false,
  tiempo_ms: 1200,
  ancho: 300,
  alto: 300,
  version_contrato: '1.1',
  huella_modelos: 'huella-modelos',
  umbrales: { max_nodulos: 3 },
  nodulos: [],
};

const NOTA_VALIDA = 'Nódulo sólido de bordes regulares; correlacionar con ecografía de control.';
const OBSERVACIONES = 'Aceptada tras revisar la ecografía de control.';

const DECISION: DecisionRegistrada = {
  decision: 'acepta',
  resultado: 'maligno',
  resultado_corregido: null,
  observaciones: OBSERVACIONES,
  creado_en: '2026-06-11T09:15:00Z',
  autor: { id: 'usuario-7', rol: 'medico' },
};

const DECISION_CORREGIDA: DecisionRegistrada = {
  ...DECISION,
  decision: 'corrige',
  resultado_corregido: 'benigno',
  observaciones: 'Corrección sintética.',
};

const ERROR_SIN_DECISION = {
  error: {
    code: 'decision_no_encontrada',
    message: 'La inferencia no tiene una decisión registrada.',
  },
};

interface FetchMock {
  mock: { calls: Array<[Request]> };
  mockResolvedValueOnce: (valor: Response | Promise<Response>) => unknown;
}

let fetchMock: FetchMock;

function responder(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  fetchMock = vi.fn(() =>
    Promise.resolve(responder(ERROR_SIN_DECISION, 404)),
  ) as unknown as FetchMock;
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  sesionPrueba.permisos = null;
  vi.unstubAllGlobals();
});

function montar(usuarioId?: string) {
  const onAbiertaChange = vi.fn();
  const onRegistrada = vi.fn();
  render(
    <ConclusionMedica
      abierta
      onAbiertaChange={onAbiertaChange}
      inferencia={INFERENCIA}
      puedeEscribir
      usuarioId={usuarioId}
      onRegistrada={onRegistrada}
    />,
  );
  return { onAbiertaChange, onRegistrada };
}

async function montarFormulario() {
  const controles = montar();
  await screen.findByRole('button', { name: 'Revisar conclusión' });
  return controles;
}

async function completarYRevisar(
  user: ReturnType<typeof userEvent.setup>,
  opcion: 'acepta' | 'corrige' | 'descarta' = 'acepta',
) {
  await user.click(
    screen.getByRole('radio', {
      name:
        opcion === 'acepta'
          ? 'Estoy de acuerdo con la clasificación'
          : opcion === 'corrige'
            ? 'Corrijo la clasificación'
            : 'Descarto este resultado',
    }),
  );
  if (opcion === 'corrige') {
    await user.selectOptions(
      screen.getByLabelText(/^Clasificación corregida por el profesional/),
      'benigno',
    );
  }
  await user.type(screen.getByLabelText(/^Observaciones clínicas/), NOTA_VALIDA);
  await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));
}

function peticionesPost() {
  return fetchMock.mock.calls.filter(([entrada]) => entrada.method === 'POST');
}

describe('ConclusionMedica P04', () => {
  it('no preselecciona decisión y muestra referencia sin diagnóstico ni veredicto', async () => {
    await montarFormulario();
    const dialogo = panelConclusion();

    expect(within(dialogo).getByText('IA: maligno')).toBeInTheDocument();
    expect(
      within(dialogo).getByText(
        'Registra tu criterio clínico. La salida original de IA no se modifica.',
      ),
    ).toBeInTheDocument();
    expect(within(dialogo).getAllByText(/La salida original de IA no se modifica/)).toHaveLength(1);
    expect(within(dialogo).queryByText('Puntuación de la clase global')).not.toBeInTheDocument();
    expect(
      within(dialogo).getByText('La puntuación no es riesgo clínico ni confianza del detector.'),
    ).toBeInTheDocument();
    expect(within(dialogo).queryByText(/50\s?%/)).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(within(dialogo).getByRole('button', { name: 'Detalles técnicos' }));
    expect(within(dialogo).getByText('Puntuación de la clase global')).toBeInTheDocument();
    expect(within(dialogo).getByText('Fecha del análisis')).toBeInTheDocument();
    expect(within(dialogo).getByText('Modelo y versión')).toBeInTheDocument();
    for (const radio of within(dialogo).getAllByRole('radio')) {
      expect(radio).not.toBeChecked();
    }
    expect(
      within(dialogo).queryByLabelText(/^Clasificación corregida por el profesional/),
    ).not.toBeInTheDocument();
  });

  it('valida categoría, corrección y nota, y enfoca el primer campo inválido', async () => {
    const user = userEvent.setup();
    await montarFormulario();

    await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));
    expect(
      screen.getByText('Selecciona una decisión sobre el resultado de IA.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Escribe una nota con tu criterio.')).toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: 'Estoy de acuerdo con la clasificación' }),
    ).toHaveFocus();

    await user.click(screen.getByRole('radio', { name: 'Corrijo la clasificación' }));
    expect(
      screen.getByLabelText(/^Clasificación corregida por el profesional/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Maligno' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Observaciones clínicas/), NOTA_VALIDA);
    await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));
    expect(
      screen.getByText('Selecciona la clasificación corregida por el profesional.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Clasificación corregida por el profesional/)).toHaveFocus();
  });

  it('envía resultado_corregido solo cuando corrige y lo omite al aceptar o descartar', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(
      responder({ ...DECISION, decision: 'corrige', resultado_corregido: 'benigno' }, 201),
    );
    const { onAbiertaChange } = await montarFormulario();

    await completarYRevisar(user, 'corrige');
    expect(
      within(panelConclusion()).getByText('Clasificación corregida por el profesional'),
    ).toBeInTheDocument();
    expect(within(panelConclusion()).getByText('Benigno')).toBeInTheDocument();
    expect(
      within(panelConclusion()).getByText(
        'Una vez registrada, esta conclusión no se puede reemplazar desde esta pantalla. La fecha y el autor se asignan en el servidor al guardar.',
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    await waitFor(() => expect(onAbiertaChange).toHaveBeenCalledWith(false));
    const envio = peticionesPost()[0]?.[0];
    expect(envio).toBeDefined();
    await expect(envio!.json()).resolves.toEqual({
      decision: 'corrige',
      resultado_corregido: 'benigno',
      observaciones: NOTA_VALIDA,
    });
  });

  it('al cambiar de corrección a acepta limpia el campo y no lo envía', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(responder(DECISION, 201));
    const { onAbiertaChange } = await montarFormulario();

    await user.click(screen.getByRole('radio', { name: 'Corrijo la clasificación' }));
    await user.selectOptions(
      screen.getByLabelText(/^Clasificación corregida por el profesional/),
      'benigno',
    );
    await user.click(screen.getByRole('radio', { name: 'Estoy de acuerdo con la clasificación' }));
    expect(
      screen.queryByLabelText(/^Clasificación corregida por el profesional/),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Observaciones clínicas/), NOTA_VALIDA);
    await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    await waitFor(() => expect(onAbiertaChange).toHaveBeenCalledWith(false));
    const envio = peticionesPost()[0]?.[0];
    await expect(envio!.json()).resolves.toEqual({
      decision: 'acepta',
      observaciones: NOTA_VALIDA,
    });
  });

  it('conserva borrador al volver a editar y advierte antes de cerrar con cambios', async () => {
    const user = userEvent.setup();
    const { onAbiertaChange } = await montarFormulario();

    await completarYRevisar(user, 'corrige');
    await user.click(screen.getByRole('button', { name: 'Volver a editar' }));
    expect(screen.getByRole('radio', { name: 'Corrijo la clasificación' })).toBeChecked();
    expect(screen.getByLabelText(/^Clasificación corregida por el profesional/)).toHaveValue(
      'benigno',
    );
    expect(screen.getByLabelText(/^Observaciones clínicas/)).toHaveValue(NOTA_VALIDA);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(onAbiertaChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Cerrar sin guardar' }));
    expect(onAbiertaChange).toHaveBeenCalledWith(false);
  });

  it('mantiene borrador y permite corregir campo concreo ante 422', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(
      responder({ error: { code: 'correccion_sin_cambio', message: 'Inválido' } }, 422),
    );
    fetchMock.mockResolvedValueOnce(responder({ ...DECISION_CORREGIDA }, 201));
    await montarFormulario();

    await completarYRevisar(user, 'corrige');
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    expect(
      await screen.findByText(
        'La clasificación corregida debe ser distinta de la clasificación original de IA.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Observaciones clínicas/)).toHaveValue(NOTA_VALIDA);
    expect(peticionesPost()).toHaveLength(1);
  });

  it('distingue 409 sin consentimiento de decision_existente y no reintenta', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(
      responder({ error: { code: 'sin_consentimiento', message: 'Sin consentimiento' } }, 409),
    );
    await montarFormulario();

    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    expect(await screen.findByText('No hay consentimiento vigente')).toBeInTheDocument();
    expect(
      screen.getByText(
        /El caso no tiene consentimiento vigente para registrar nuevas conclusiones/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar registro' })).not.toBeInTheDocument();
    expect(peticionesPost()).toHaveLength(1);
  });

  it('muestra la conclusión ajena registrada en conflicto sin sobrescribir', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(
      responder({ error: { code: 'decision_existente', message: 'Ya existe' } }, 409),
    );
    fetchMock.mockResolvedValueOnce(responder(DECISION));
    await montarFormulario();

    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    expect(await screen.findByText('Conclusión ya registrada')).toBeInTheDocument();
    expect(screen.getByText('Otra conclusión ya estaba registrada')).toBeInTheDocument();
    expect(screen.getByText('Médico')).toBeInTheDocument();
    expect(screen.queryByText('usuario-7')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Registrar conclusión|Reintentar registro/ }),
    ).not.toBeInTheDocument();
    expect(peticionesPost()).toHaveLength(1);
  });

  it('bloquea la escritura ante 403 y no reenvía', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(responder({ error: { code: 'forbidden' } }, 403));
    await montarFormulario();

    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    expect(
      await screen.findByText('No tienes permiso para realizar esta acción'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reintentar registro' })).not.toBeInTheDocument();
    expect(peticionesPost()).toHaveLength(1);
  });

  it('reconcilia respuesta perdida comparando y mostrando conflicto si difiere', async () => {
    const user = userEvent.setup();
    let getCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        if (entrada.method === 'POST') throw new TypeError('respuesta perdida');
        getCount += 1;
        return getCount === 1 ? responder(ERROR_SIN_DECISION, 404) : responder(DECISION_CORREGIDA);
      }),
    );
    document.body.innerHTML = '';
    render(
      <ConclusionMedica abierta onAbiertaChange={vi.fn()} inferencia={INFERENCIA} puedeEscribir />,
    );
    await screen.findByRole('button', { name: 'Revisar conclusión' });
    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    expect(await screen.findByText('Otra conclusión ya estaba registrada')).toBeInTheDocument();
    expect(screen.getByText('Benigno')).toBeInTheDocument();
  });

  it('no atribuye una conclusión ajena de igual contenido al reconciliar respuesta incierta', async () => {
    const user = userEvent.setup();
    const coincidente = {
      ...DECISION,
      observaciones: NOTA_VALIDA,
      autor: { id: 'otro-profesional', rol: 'doctor' },
    };
    let getCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        if (entrada.method === 'POST') throw new TypeError('respuesta perdida');
        getCount += 1;
        return getCount === 1 ? responder(ERROR_SIN_DECISION, 404) : responder(coincidente);
      }),
    );
    const { onRegistrada } = montar('usuario-7');
    await screen.findByRole('button', { name: 'Revisar conclusión' });
    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    expect(await screen.findByText('Otra conclusión ya estaba registrada')).toBeInTheDocument();
    expect(onRegistrada).toHaveBeenCalledWith(coincidente);
  });

  it('reconcilia respuesta incierta propia con igual contenido sin marcarla como ajena', async () => {
    const user = userEvent.setup();
    const propia = {
      ...DECISION,
      observaciones: NOTA_VALIDA,
      autor: { id: 'usuario-7', rol: 'doctor' },
    };
    let getCount = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (entrada: Request) => {
        if (entrada.method === 'POST') throw new TypeError('respuesta perdida');
        getCount += 1;
        return getCount === 1 ? responder(ERROR_SIN_DECISION, 404) : responder(propia);
      }),
    );
    const { onRegistrada } = montar('usuario-7');
    await screen.findByRole('button', { name: 'Revisar conclusión' });
    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    await waitFor(() => expect(onRegistrada).toHaveBeenCalledWith(propia));
    expect(screen.queryByText('Otra conclusión ya estaba registrada')).not.toBeInTheDocument();
  });

  it('limpia todo el estado al cambiar de inferencia', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ConclusionMedica abierta onAbiertaChange={vi.fn()} inferencia={INFERENCIA} puedeEscribir />,
    );
    await screen.findByRole('button', { name: 'Revisar conclusión' });
    await user.click(screen.getByRole('radio', { name: 'Corrijo la clasificación' }));
    await user.selectOptions(
      screen.getByLabelText(/^Clasificación corregida por el profesional/),
      'benigno',
    );
    await user.type(screen.getByLabelText(/^Observaciones clínicas/), NOTA_VALIDA);

    rerender(
      <ConclusionMedica
        abierta
        onAbiertaChange={vi.fn()}
        inferencia={{ ...INFERENCIA, id: 'inferencia-2' }}
        puedeEscribir
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Corrijo la clasificación' })).not.toBeChecked(),
    );
    expect(screen.queryByLabelText(/^Clasificación corregida/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Observaciones clínicas/)).toHaveValue('');
  });
});

describe('Lectura de conclusión y contexto', () => {
  it('muestra lectura separada del permiso de escritura y rol histórico desconocido', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      responder({
        ...DECISION_CORREGIDA,
        observaciones: '',
        autor: { id: 'u', rol: null },
      }),
    );
    render(
      <ResultadoConclusion
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        puedeEscribir={false}
      />,
    );
    expect(await screen.findByText('Registrada')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver conclusión' }));
    const dialogo = await esperarPanelConclusion();
    expect(within(dialogo).getByText('Sin rol registrado')).toBeInTheDocument();
    expect(within(dialogo).getByText('Benigno')).toBeInTheDocument();
    expect(
      within(dialogo).queryByRole('button', { name: /Registrar conclusión/ }),
    ).not.toBeInTheDocument();
  });

  it('sin permiso de escritura no ofrece registrar cuando no hay conclusión', async () => {
    render(
      <ResultadoConclusion
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        puedeEscribir={false}
      />,
    );
    expect(
      await screen.findByText(
        'No tienes permiso para registrar conclusiones; la lectura autorizada sigue disponible.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar conclusión' })).not.toBeInTheDocument();
  });

  it('propaga paciente, caso, ecografía y análisis al diálogo desde ResultadoInferencia', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    const imagen = { ...imagenesDemo[0]!, id: 'imagen-1', caso_id: 'caso-1' };
    sesionPrueba.permisos = ['inferencia.ejecutar'];
    render(
      <ResultadoInferencia
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        imagenes={[imagen]}
        pacienteCodigo="PAC-0001"
        casoCodigo="CASO-0001"
        imagen={imagen}
        onRefrescar={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const boton = await screen.findByRole('button', { name: 'Registrar conclusión' });
    expect(boton).toBeEnabled();
    await user.click(boton);
    const dialogo = await esperarPanelConclusion();
    expect(within(dialogo).getByText('PAC-0001')).toBeInTheDocument();
    expect(within(dialogo).getByText('CASO-0001')).toBeInTheDocument();
    expect(within(dialogo).getByText(/Ecografía 1 de 1/)).toBeInTheDocument();
    expect(within(dialogo).queryByText(/Swin 1.0/)).not.toBeInTheDocument();
    expect(within(dialogo).getByText('Análisis del resultado')).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Detalles técnicos' }));
    expect(within(dialogo).getAllByText(/Swin 1.0/).length).toBeGreaterThan(0);
    expect(within(dialogo).queryByText('No disponible')).not.toBeInTheDocument();
  });

  it('no anuncia guardado propio si la sesión no permite verificar la autoría', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(responder(DECISION, 201));
    fetchMock.mockResolvedValueOnce(responder(DECISION));
    render(<ResultadoConclusion inferencia={INFERENCIA_COMPLETA} casoId="caso-1" puedeEscribir />);
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusión' }));
    const dialogo = await esperarPanelConclusion();
    await user.click(
      within(dialogo).getByRole('radio', { name: 'Estoy de acuerdo con la clasificación' }),
    );
    await user.type(within(dialogo).getByLabelText(/^Observaciones clínicas/), NOTA_VALIDA);
    await user.click(within(dialogo).getByRole('button', { name: 'Revisar conclusión' }));
    await user.click(within(dialogo).getByRole('button', { name: 'Registrar conclusión' }));
    await waitFor(() => expect(sinPanelConclusion()).not.toBeInTheDocument());
    expect(await screen.findByText('Registrada')).toBeInTheDocument();
    expect(screen.queryByText('Conclusión registrada')).not.toBeInTheDocument();
  });

  it('no es modal y conserva el borrador mientras el visor sigue interactivo', async () => {
    const user = userEvent.setup();
    const accionVisor = vi.fn();
    render(
      <>
        <button type="button" onClick={accionVisor}>
          Acercar ecografía de prueba
        </button>
        <ConclusionMedica abierta onAbiertaChange={vi.fn()} inferencia={INFERENCIA} puedeEscribir />
      </>,
    );
    await screen.findByRole('button', { name: 'Revisar conclusión' });
    await user.type(screen.getByLabelText(/^Observaciones clínicas/), NOTA_VALIDA);
    await user.click(screen.getByRole('button', { name: 'Acercar ecografía de prueba' }));
    expect(accionVisor).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/^Observaciones clínicas/)).toHaveValue(NOTA_VALIDA);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(panelConclusion()).toBeInTheDocument();
  });

  it('no permite escribir sin sesión ni permiso explícito en ResultadoInferencia', async () => {
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    const imagen = { ...imagenesDemo[0]!, id: 'imagen-1', caso_id: 'caso-1' };
    render(
      <ResultadoInferencia
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        imagenes={[imagen]}
        imagen={imagen}
        onRefrescar={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    expect(
      await screen.findByText(
        'No tienes permiso para registrar conclusiones; la lectura autorizada sigue disponible.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar conclusión' })).not.toBeInTheDocument();
  });

  it('humaniza roles internos conocidos y conserva el fallback de roles futuros', () => {
    expect(etiquetaRol('doctor')).toBe('Médico');
    expect(etiquetaRol('medico')).toBe('Médico');
    expect(etiquetaRol('rol-futuro')).toBe('rol-futuro');
    expect(etiquetaRol(null)).toBe('Sin rol registrado');
  });

  it('sin_nodulo no muestra porcentaje ficticio ni afirma ausencia de enfermedad', async () => {
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    render(
      <ConclusionMedica
        abierta
        onAbiertaChange={vi.fn()}
        inferencia={{ ...INFERENCIA, resultado: 'sin_nodulo', confianza: null }}
        puedeEscribir
      />,
    );
    await screen.findByRole('button', { name: 'Revisar conclusión' });
    const dialogo = panelConclusion();
    expect(within(dialogo).queryByText('No aplica (sin nódulo detectado)')).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(within(dialogo).getByRole('button', { name: 'Detalles técnicos' }));
    expect(within(dialogo).getByText('No aplica (sin nódulo detectado)')).toBeInTheDocument();
    expect(
      within(dialogo).getByText(
        'La IA no detectó nódulos en esta imagen. Esto no confirma ausencia de enfermedad.',
      ),
    ).toBeInTheDocument();
  });
});
