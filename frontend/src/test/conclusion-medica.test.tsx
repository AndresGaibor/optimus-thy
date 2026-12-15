import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DecisionRegistrada } from '../api/decisiones';
import type { Inferencia } from '../api/resultados';
import { ConclusionMedica } from '../pages/medico/ConclusionMedica';
import type { CategoriaConclusion } from '../pages/medico/conclusion/compartidos';
import { ResultadoConclusion } from '../pages/medico/resultados/ResultadoConclusion';
import { formatearProbabilidad } from '../pages/medico/resultadosFormato';

const INFERENCIA = {
  id: 'inferencia-1',
  caso_id: 'caso-1',
  resultado: 'maligno',
  confianza: 0.87,
  creado_en: '2026-06-10T14:30:00Z',
  modelo: { nombre: 'Swin', version: '1.0' },
};

const NOTA_VALIDA = 'Nódulo sólido de bordes regulares; correlacionar con ecografía de control.';
const OBSERVACIONES = 'Aceptada tras revisar la ecografía de control.';

const INFERENCIA_COMPLETA: Inferencia = {
  id: INFERENCIA.id,
  imagen_id: 'imagen-1',
  modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
  resultado: INFERENCIA.resultado,
  confianza: INFERENCIA.confianza,
  revisada: false,
  tiempo_ms: 1200,
  ancho: 300,
  alto: 300,
  version_contrato: '1.1',
  huella_modelos: 'huella-modelos',
  umbrales: { max_nodulos: 3 },
  creado_en: INFERENCIA.creado_en,
  nodulos: [],
};

const DECISION: DecisionRegistrada = {
  decision: 'acepta',
  observaciones: OBSERVACIONES,
  creado_en: '2026-06-11T09:15:00Z',
  autor: { id: 'usuario-7', rol: 'medico' },
};

const ERROR_SIN_DECISION = {
  error: {
    code: 'decision_no_encontrada',
    message: 'La inferencia no tiene una decisión registrada.',
  },
};

interface FetchMock {
  mock: { calls: Array<[Request]> };
  mockResolvedValueOnce: (valor: Response) => unknown;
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
  vi.unstubAllGlobals();
});

function montar() {
  const onAbiertaChange = vi.fn();
  const onRegistrada = vi.fn();
  render(
    <ConclusionMedica
      abierta
      onAbiertaChange={onAbiertaChange}
      inferencia={INFERENCIA}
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

async function completarYRevisar(user: UserEvent, categoria: CategoriaConclusion = 'acepta') {
  await user.selectOptions(screen.getByLabelText(/^Categoría/), categoria);
  await user.type(screen.getByLabelText(/^Observaciones/), NOTA_VALIDA);
  await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));
}

describe('ConclusionMedica', () => {
  it('muestra la predicción como referencia, sin avisar que no se guarda', async () => {
    await montarFormulario();
    const dialogo = screen.getByRole('dialog');

    expect(within(dialogo).getByText('IA: maligno')).toBeInTheDocument();
    expect(within(dialogo).getByText(formatearProbabilidad(0.87))).toBeInTheDocument();
    expect(within(dialogo).getByText('La predicción no se modifica')).toBeInTheDocument();
    expect(within(dialogo).queryByText(/no se guardará|no se enviará/i)).not.toBeInTheDocument();
  });

  it('valida categoría y nota antes de confirmar', async () => {
    const user = userEvent.setup();
    await montarFormulario();

    await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));

    expect(screen.getByText('Selecciona una categoría para tu conclusión.')).toBeInTheDocument();
    expect(screen.getByText('Escribe una nota con tu criterio.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Revisa tu conclusión' })).not.toBeInTheDocument();
  });

  it('exige una nota con el mínimo de caracteres', async () => {
    const user = userEvent.setup();
    await montarFormulario();

    await user.selectOptions(screen.getByLabelText(/^Categoría/), 'corrige');
    await user.type(screen.getByLabelText(/^Observaciones/), 'Muy corta');
    await user.click(screen.getByRole('button', { name: 'Revisar conclusión' }));

    expect(screen.getByText('La nota debe tener al menos 10 caracteres.')).toBeInTheDocument();
  });

  it('envía la conclusión y cierra con aviso', async () => {
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(responder(DECISION, 201));
    const user = userEvent.setup();
    const { onAbiertaChange, onRegistrada } = await montarFormulario();

    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));

    await waitFor(() => expect(onAbiertaChange).toHaveBeenCalledWith(false));
    expect(onRegistrada).toHaveBeenCalledWith(DECISION);

    const envio = fetchMock.mock.calls.find(([entrada]) => entrada.method === 'POST')?.[0];
    if (!envio) throw new Error('No se envió la decisión al servidor.');
    await expect(envio.json()).resolves.toEqual({
      decision: 'acepta',
      observaciones: NOTA_VALIDA,
    });
  });

  it('abre en modo lectura cuando el servidor responde 409', async () => {
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(
      responder({ error: { code: 'decision_existente', message: 'Ya existe' } }, 409),
    );
    fetchMock.mockResolvedValueOnce(responder(DECISION));
    const user = userEvent.setup();
    const { onAbiertaChange } = await montarFormulario();

    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));

    expect(await screen.findByText('Conclusión ya registrada')).toBeInTheDocument();
    expect(screen.getByText('Aceptado')).toBeInTheDocument();
    expect(screen.getByText(OBSERVACIONES)).toBeInTheDocument();
    expect(screen.getByText('medico')).toBeInTheDocument();
    expect(screen.queryByText('usuario-7')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Detalles técnicos' }));
    expect(screen.getByText('usuario-7')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /enviar|reenviar/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/decision_existente|409/i)).not.toBeInTheDocument();
    expect(onAbiertaChange).not.toHaveBeenCalled();
  });

  it('abre en modo lectura si la inferencia ya tiene decisión', async () => {
    fetchMock.mockResolvedValueOnce(responder(DECISION));
    montar();

    expect(await screen.findByText('Conclusión ya registrada')).toBeInTheDocument();
    expect(screen.getByText(OBSERVACIONES)).toBeInTheDocument();
    expect(screen.getByText('medico')).toBeInTheDocument();
    expect(screen.queryByText('usuario-7')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Revisar conclusión' })).not.toBeInTheDocument();
  });

  it('no abre una conclusión mientras está bloqueada o el contexto no se verifica', async () => {
    const { unmount } = render(
      <ResultadoConclusion
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        bloqueado
        contextoVerificado
      />,
    );

    expect(await screen.findByRole('button', { name: 'Registrar conclusión' })).toBeDisabled();
    unmount();
    render(
      <ResultadoConclusion
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        contextoVerificado={false}
      />,
    );
    expect(
      await screen.findByText('No se pudo verificar el contexto clínico.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar conclusión' })).toBeDisabled();
  });

  it('no muestra UUID permanentes y ofrece referencias legibles y detalle técnico en el diálogo', async () => {
    const user = userEvent.setup();
    render(
      <ResultadoConclusion
        inferencia={INFERENCIA_COMPLETA}
        casoId="caso-1"
        contextoClinico={{
          pacienteCodigo: 'PAC-0001',
          casoCodigo: 'CASO-0001',
          imagenReferencia: 'Ecografía 1 de 1 · registrada el 10 jun 2026, 09:00',
          inferenciaReferencia: '10 jun 2026, 09:30 · Swin 1.0',
        }}
        contextoVerificado
      />,
    );

    expect(await screen.findByRole('button', { name: 'Registrar conclusión' })).toBeEnabled();
    expect(screen.queryByText('caso-1')).not.toBeInTheDocument();
    expect(screen.queryByText('inferencia-1')).not.toBeInTheDocument();
    expect(screen.queryByText('imagen-1')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText('PAC-0001')).toBeInTheDocument();
    expect(within(dialogo).getByText('CASO-0001')).toBeInTheDocument();
    expect(
      within(dialogo).getByText('Ecografía 1 de 1 · registrada el 10 jun 2026, 09:00'),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText('10 jun 2026, 09:30 · Swin 1.0')).toBeInTheDocument();
    expect(within(dialogo).queryByText('caso-1')).not.toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Detalles técnicos' }));
    expect(within(dialogo).getByText('caso-1')).toBeInTheDocument();
    expect(within(dialogo).getByText('inferencia-1')).toBeInTheDocument();
    expect(within(dialogo).getByText('imagen-1')).toBeInTheDocument();
    await completarYRevisar(user);
    expect(within(dialogo).getByText('CASO-0001')).toBeInTheDocument();
  });

  it('reconcilia el timeout y permite un único reintento explícito si el GET no encuentra decisión', async () => {
    let postCount = 0;
    const fetchConclusion = vi.fn(async (entrada: Request) => {
      if (entrada.method === 'POST') {
        postCount += 1;
        return postCount === 1
          ? Promise.reject(new TypeError('timeout'))
          : Promise.resolve(responder(DECISION, 201));
      }
      return responder(ERROR_SIN_DECISION, 404);
    });
    vi.stubGlobal('fetch', fetchConclusion);
    const user = userEvent.setup();
    render(<ResultadoConclusion inferencia={INFERENCIA_COMPLETA} casoId="caso-1" />);
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusión' }));
    const dialogo = await screen.findByRole('dialog');
    await completarYRevisar(user);
    await user.click(within(dialogo).getByRole('button', { name: 'Registrar conclusión' }));

    expect(
      await screen.findByText(
        'No se pudo confirmar el guardado. Comprueba la conclusión antes de reintentar.',
      ),
    ).toBeInTheDocument();
    expect(
      fetchConclusion.mock.calls.filter(([entrada]) => entrada.method === 'POST'),
    ).toHaveLength(1);

    await user.click(within(dialogo).getByRole('button', { name: 'Reintentar registro' }));
    await waitFor(() => expect(postCount).toBe(2));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Conclusión registrada'),
    );
  });

  it('muestra un error sin detalles y reintenta el envío', async () => {
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    fetchMock.mockResolvedValueOnce(
      responder({ error: { code: 'internal_error', message: 'Traceback secreto' } }, 500),
    );
    fetchMock.mockResolvedValueOnce(responder(DECISION, 201));
    const user = userEvent.setup();
    const { onRegistrada } = await montarFormulario();

    await completarYRevisar(user);
    await user.click(screen.getByRole('button', { name: 'Registrar conclusión' }));

    expect(await screen.findByText('Conclusión ya registrada')).toBeInTheDocument();
    expect(screen.queryByText(/Traceback secreto/)).not.toBeInTheDocument();
    expect(onRegistrada).toHaveBeenCalledWith(DECISION);
    expect(fetchMock.mock.calls.filter(([entrada]) => entrada.method === 'POST')).toHaveLength(1);
  });

  it('reintenta la consulta inicial cuando falla', async () => {
    fetchMock.mockResolvedValueOnce(
      responder({ error: { code: 'internal_error', message: 'sin conexión' } }, 500),
    );
    fetchMock.mockResolvedValueOnce(responder(ERROR_SIN_DECISION, 404));
    const user = userEvent.setup();
    montar();

    expect(await screen.findByText('No se pudo consultar la conclusión')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('button', { name: 'Revisar conclusión' })).toBeInTheDocument();
  });

  it('vuelve al formulario conservando lo escrito', async () => {
    const user = userEvent.setup();
    await montarFormulario();

    await completarYRevisar(user, 'descarta');
    await user.click(screen.getByRole('button', { name: 'Volver a editar' }));

    expect(screen.getByLabelText(/^Categoría/)).toHaveValue('descarta');
    expect(screen.getByLabelText(/^Observaciones/)).toHaveValue(NOTA_VALIDA);
    expect(screen.getByRole('heading', { name: 'Conclusión del médico' })).toBeInTheDocument();
  });

  it('notifica el cierre al contenedor', async () => {
    const user = userEvent.setup();
    const { onAbiertaChange } = await montarFormulario();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onAbiertaChange).toHaveBeenCalledWith(false);
  });
});

describe('ResultadoConclusion con registro incierto', () => {
  function montarContenedor() {
    let decisionDisponible = false;
    const fetchContenedor = vi.fn(async (entrada: Request) => {
      const url = new URL(entrada.url, 'http://localhost');
      if (entrada.method === 'POST' && url.pathname.endsWith('/decision')) {
        throw new TypeError('Fallo de red simulado');
      }
      if (entrada.method === 'GET' && url.pathname.endsWith('/decision')) {
        return decisionDisponible ? responder(DECISION) : responder(ERROR_SIN_DECISION, 404);
      }
      return responder({ error: { code: 'no_encontrado' } }, 404);
    });
    vi.stubGlobal('fetch', fetchContenedor);
    render(<ResultadoConclusion inferencia={INFERENCIA_COMPLETA} casoId="caso-1" />);
    return {
      fetchContenedor,
      habilitarDecision: () => {
        decisionDisponible = true;
      },
    };
  }

  async function provocarRegistroIncierto(user: UserEvent) {
    await user.click(await screen.findByRole('button', { name: 'Registrar conclusión' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Conclusión del médico' });
    await completarYRevisar(user);
    await user.click(within(dialogo).getByRole('button', { name: 'Registrar conclusión' }));
    expect(
      await screen.findByText(
        'No se pudo confirmar el guardado. Comprueba la conclusión antes de reintentar.',
      ),
    ).toBeInTheDocument();
  }

  async function cerrarYEsperarContenedor(user: UserEvent) {
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    return screen.findByRole('button', { name: 'Registrar conclusión' });
  }

  it('consulta la decisión real al reabrir y la muestra en lectura', async () => {
    const user = userEvent.setup();
    const { fetchContenedor, habilitarDecision } = montarContenedor();

    await provocarRegistroIncierto(user);
    const reabrir = await cerrarYEsperarContenedor(user);

    habilitarDecision();
    await user.click(reabrir);

    const dialogo = await screen.findByRole('dialog');
    expect(await within(dialogo).findByText('Conclusión ya registrada')).toBeInTheDocument();
    expect(within(dialogo).getByText(OBSERVACIONES)).toBeInTheDocument();
    expect(within(dialogo).queryByText('usuario-7')).not.toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Detalles técnicos' }));
    expect(within(dialogo).getByText('usuario-7')).toBeInTheDocument();
    expect(
      within(dialogo).queryByRole('button', { name: 'Revisar conclusión' }),
    ).not.toBeInTheDocument();

    const envios = fetchContenedor.mock.calls.filter(([entrada]) => entrada.method === 'POST');
    expect(envios).toHaveLength(1);
  });

  it('permite solo un reintento tras comprobar que no hay decisión', async () => {
    const user = userEvent.setup();
    const { fetchContenedor } = montarContenedor();

    await provocarRegistroIncierto(user);
    const reabrir = await cerrarYEsperarContenedor(user);

    await user.click(reabrir);

    const dialogo = await screen.findByRole('dialog');
    const reintentar = await within(dialogo).findByRole('button', { name: 'Reintentar registro' });
    await user.click(reintentar);
    await waitFor(() =>
      expect(
        fetchContenedor.mock.calls.filter(([entrada]) => entrada.method === 'POST'),
      ).toHaveLength(2),
    );
    await waitFor(() =>
      expect(
        within(dialogo).queryByRole('button', { name: 'Reintentar registro' }),
      ).not.toBeInTheDocument(),
    );
    expect(
      within(dialogo).getByText(
        'No se pudo confirmar el guardado. Comprueba la conclusión antes de reintentar.',
      ),
    ).toBeInTheDocument();

    const envios = fetchContenedor.mock.calls.filter(([entrada]) => entrada.method === 'POST');
    expect(envios).toHaveLength(2);
  });
});
