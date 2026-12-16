import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Inferencia } from '../api/resultados';
import { InferenciaContexto } from '../pages/medico/inferencia/InferenciaContexto';
import { WorkspacePanelCaso } from '../pages/medico/inferencia/WorkspacePanelCaso';
import { PanelResultadoWorkspace } from '../pages/medico/inferencia/PanelResultadoWorkspace';
import { ResultadoConclusion } from '../pages/medico/resultados/ResultadoConclusion';

const CASO = {
  id: 'caso-1',
  codigo: 'CASO-0001',
  paciente_id: 'pac-1',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-05-10T09:00:00Z',
};

const NODULO = {
  indice: 1,
  clase: 'benigno',
  confianza: 0.9,
  probabilidad_benigno: 0.9,
  probabilidad_maligno: 0.1,
  caja: { x: 10, y: 10, w: 80, h: 80 },
  region_analizada: null,
  pixeles_mascara: 1200,
  artefactos: { mascara_url: null, mgac_url: null, xml_url: null, superposicion_url: null },
};

function inferencia(cambios: Partial<Inferencia> = {}): Inferencia {
  return {
    id: 'inf-1',
    imagen_id: 'img-1',
    modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
    resultado: 'benigno',
    confianza: 0.9,
    revisada: false,
    tiempo_ms: 1200,
    ancho: 300,
    alto: 300,
    version_contrato: '1.1',
    huella_modelos: 'huella',
    umbrales: { max_nodulos: 3 },
    creado_en: '2026-05-10T09:10:00Z',
    nodulos: [NODULO],
    ...cambios,
  };
}

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      json({ error: { code: 'decision_no_encontrada', message: 'Sin decisión' } }, 404),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('contexto clínico P02.2', () => {
  it('con un caso muestra texto y no selector; con varios, selector con código y fecha', () => {
    const { rerender } = render(
      <MemoryRouter>
        <InferenciaContexto
          pacienteCodigo="PAC-0001"
          casos={[CASO]}
          casoId={CASO.id}
          onCambiarCaso={vi.fn()}
          cambiarBloqueado={false}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByLabelText('Caso clínico')).not.toBeInTheDocument();
    expect(screen.getByText('Paciente PAC-0001 · Caso CASO-0001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al caso' })).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <InferenciaContexto
          pacienteCodigo="PAC-0001"
          casos={[CASO, { ...CASO, id: 'caso-2', codigo: 'CASO-0002' }]}
          casoId={CASO.id}
          onCambiarCaso={vi.fn()}
          cambiarBloqueado={false}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('Paciente PAC-0001 · Caso CASO-0001')).toBeInTheDocument();
    const selector = screen.getByLabelText('Caso clínico');
    expect(selector).toHaveValue('caso-1');
    expect(within(selector).getByRole('option', { name: /CASO-0001 · / })).toBeInTheDocument();
    expect(within(selector).getByRole('option', { name: /CASO-0002 · / })).toBeInTheDocument();
  });

  it('si falta código de caso muestra Código no disponible y bloquea Volver al caso', () => {
    render(
      <MemoryRouter>
        <InferenciaContexto
          pacienteCodigo="PAC-0001"
          casos={[]}
          casoId="caso-desconocido"
          onCambiarCaso={vi.fn()}
          cambiarBloqueado={false}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('Paciente PAC-0001 · Caso Código no disponible')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver al caso' })).toBeDisabled();
  });
});

describe('workspace y panel de resultado P02.2', () => {
  const baseProps = {
    casoId: CASO.id,
    casoCodigo: CASO.codigo,
    pacienteCodigo: 'PAC-0001',
    imagenId: 'img-1',
    imagen: null,
    imagenes: [],
    trabajoImagen: null,
    trabajoImagenId: null,
    estadoTrabajo: null,
    trabajoInferenciaId: null,
    resultado: inferencia(),
    resultadoVerificado: true,
    errorTrabajo: null,
    errorConsulta: null,
    errorOperacion: null,
    encoladoIncierto: false,
    errorResultados: null,
    puedeAnalizar: true,
    preparando: false,
    motivoNoAnalizar: null,
    bloqueado: false,
    puedeEscribir: true,
    resultadosSinVerificar: false,
    resultados: [inferencia()],
    cargandoResultados: false,
    historial: [inferencia()],
    nodulo: NODULO,
    resultadoPrevio: false,
    contextoResultado: undefined,
    contextoVerificado: true,
    onIniciar: vi.fn(),
    onReintentarConsulta: vi.fn(),
    onComprobarEstado: vi.fn(),
    onCargarResultado: vi.fn(),
    onSeleccionarHistorial: vi.fn(),
    onSeleccionarIndice: vi.fn(),
    onRegistrada: vi.fn(),
  };

  it('con resultado verificado sin trabajo activo muestra solo Resultado de IA y Conclusión médica', () => {
    render(
      <MemoryRouter>
        <WorkspacePanelCaso {...baseProps} />
      </MemoryRouter>,
    );
    expect(screen.queryByText('Análisis de esta ecografía')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Resultado de IA' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Conclusión médica' })).toBeInTheDocument();
    expect(screen.getByText('Análisis completado')).toBeInTheDocument();
    expect(screen.getByText('10 may 2026, 04:10 · Swin 1.0')).toBeInTheDocument();
    expect(screen.getAllByText(/10 may 2026/)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeInTheDocument();
  });

  it('conserva la tarjeta de preparación cuando hay trabajo activo', () => {
    render(
      <MemoryRouter>
        <WorkspacePanelCaso {...baseProps} estadoTrabajo="en_proceso" trabajoImagenId="img-1" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Análisis de esta ecografía')).toBeInTheDocument();
    expect(screen.getByText('Análisis en curso')).toBeInTheDocument();
  });

  it('con varios análisis muestra historial, Más reciente solo si el orden es verificable y enlace exacto', () => {
    const reciente = inferencia({ id: 'inf-reciente', creado_en: '2026-05-11T09:10:00Z' });
    const anterior = inferencia({ id: 'inf-anterior', creado_en: '2026-05-10T09:10:00Z' });
    const { rerender } = render(
      <MemoryRouter>
        <PanelResultadoWorkspace
          casoId={CASO.id}
          resultado={reciente}
          historial={[reciente, anterior]}
          nodulo={NODULO}
          bloqueado={false}
          contextoVerificado
          resultadoPrevio={false}
          contextoResultado={undefined}
          onSeleccionarHistorial={vi.fn()}
          onSeleccionarIndice={vi.fn()}
          onRegistrada={vi.fn()}
        />
      </MemoryRouter>,
    );
    const selector = screen.getByLabelText('Historial de análisis');
    expect(within(selector).getByRole('option', { name: /Más reciente/ })).toHaveValue(
      'inf-reciente',
    );
    expect(screen.getByRole('link', { name: 'Ver informe e historial' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-1?tab=resultados&inferencia=inf-reciente',
    );

    const repetida = inferencia({ id: 'inf-repeticion', creado_en: reciente.creado_en });
    rerender(
      <MemoryRouter>
        <PanelResultadoWorkspace
          casoId={CASO.id}
          resultado={reciente}
          historial={[reciente, repetida]}
          nodulo={NODULO}
          bloqueado={false}
          contextoVerificado
          resultadoPrevio
          contextoResultado={undefined}
          onSeleccionarHistorial={vi.fn()}
          onSeleccionarIndice={vi.fn()}
          onRegistrada={vi.fn()}
        />
      </MemoryRouter>,
    );
    const selector2 = screen.getByLabelText('Historial de análisis');
    expect(within(selector2).queryByText(/Más reciente/)).not.toBeInTheDocument();
    expect(
      within(selector2)
        .getAllByRole('option')
        .some((o) => o.textContent?.includes('inf-rep')),
    ).toBe(true);
    expect(screen.getByText('Análisis anterior')).toBeInTheDocument();
  });

  it('desambigua mismo minuto, segundos y timestamps equivalentes sin UUID como etiqueta principal', () => {
    const base = '2026-05-11T09:10:';
    const a = inferencia({ id: 'inf-h-a', creado_en: `${base}15Z` });
    const b = inferencia({ id: 'inf-h-b', creado_en: `${base}42Z` });
    const c = inferencia({ id: 'inf-h-c', creado_en: '2026-05-11T04:10:15-05:00' });
    render(
      <MemoryRouter>
        <PanelResultadoWorkspace
          casoId={CASO.id}
          resultado={b}
          historial={[b, a, c]}
          nodulo={NODULO}
          bloqueado={false}
          contextoVerificado
          resultadoPrevio={false}
          contextoResultado={undefined}
          onSeleccionarHistorial={vi.fn()}
          onSeleccionarIndice={vi.fn()}
          onRegistrada={vi.fn()}
        />
      </MemoryRouter>,
    );
    const selector = screen.getByLabelText('Historial de análisis');
    const opciones = within(selector).getAllByRole('option');
    const etiquetas = opciones.map((opcion) => opcion.textContent ?? '');
    expect(opciones.map((opcion) => (opcion as HTMLOptionElement).value)).toEqual([
      'inf-h-b',
      'inf-h-a',
      'inf-h-c',
    ]);
    expect(new Set(etiquetas).size).toBe(3);
    const etiquetaB = etiquetas.find((texto) => texto.includes('04:10:42')) ?? '';
    expect(etiquetaB).toContain('Más reciente');
    const etiquetasEquivalentes = etiquetas.filter((texto) => texto.includes('04:10:15'));
    expect(etiquetasEquivalentes).toHaveLength(2);
    expect(etiquetasEquivalentes.some((texto) => texto.includes('inf-h-a'))).toBe(true);
    expect(etiquetasEquivalentes.some((texto) => texto.includes('inf-h-c'))).toBe(true);
    expect(etiquetas.every((texto) => !/[0-9a-f]{8}-[0-9a-f]{4}-/i.test(texto))).toBe(true);
  });
});

describe('estados de conclusión P02.2', () => {
  it('muestra Pendiente de revisión y el copy obligatorio', async () => {
    render(
      <MemoryRouter>
        <ResultadoConclusion inferencia={inferencia()} casoId={CASO.id} puedeEscribir />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Pendiente de revisión')).toBeInTheDocument();
    expect(
      screen.getByText('Registra tu criterio clínico de forma independiente de la IA.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar conclusión' })).toBeEnabled();
    expect(screen.queryByText('inf-1')).not.toBeInTheDocument();
  });

  it('muestra Registrada, decisión, fecha y observaciones solo si existen', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith('/decision')) {
        return json({
          decision: 'corrige',
          resultado: 'maligno',
          resultado_corregido: 'benigno',
          observaciones: '',
          creado_en: '2026-05-11T10:30:00Z',
          autor: { id: 'autor-uuid', rol: 'doctor' },
        });
      }
      return json({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter>
        <ResultadoConclusion inferencia={inferencia()} casoId={CASO.id} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Registrada')).toBeInTheDocument();
    expect(
      screen.getByText('Decisión sobre el resultado de IA: Corrijo la clasificación'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Registrada el/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver conclusión' })).toBeInTheDocument();
    expect(document.querySelectorAll('dd')).toHaveLength(0);
    expect(screen.queryByText('autor-uuid')).not.toBeInTheDocument();
  });

  it('muestra Sin verificar cuando falla la consulta y permite reintentar', async () => {
    const fetchMock = vi.fn(async () => json({ error: { code: 'interno' } }, 500));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter>
        <ResultadoConclusion inferencia={inferencia()} casoId={CASO.id} />
      </MemoryRouter>,
    );
    expect(await screen.findByText('Sin verificar')).toBeInTheDocument();
    expect(screen.getByText('No se pudo consultar la conclusión')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('bloquea el registro cuando el contexto no se verifica', async () => {
    render(
      <MemoryRouter>
        <ResultadoConclusion
          inferencia={inferencia()}
          casoId={CASO.id}
          contextoVerificado={false}
          puedeEscribir
        />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByText('No se pudo verificar el contexto clínico.')).toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Registrar conclusión' })).toBeDisabled();
  });
});
