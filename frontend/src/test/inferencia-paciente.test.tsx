import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InferenciaPacientePage } from '../pages/medico/InferenciaPacientePage';

const PACIENTE = {
  id: 'pac-demo',
  codigo: 'PAC-0001',
  creado_en: '2026-03-10T10:15:00Z',
  total_casos: 1,
  casos: [
    {
      id: 'caso-demo',
      codigo: 'CASO-0001',
      paciente_id: 'pac-demo',
      paciente_codigo: 'PAC-0001',
      creado_en: '2026-05-10T09:00:00Z',
    },
  ],
};

const IMAGEN = {
  id: 'imagen-demo',
  caso_id: 'caso-demo',
  sha256: 'a'.repeat(64),
  formato: 'png',
  ancho: 314,
  alto: 402,
  tamano_bytes: 2048,
  sin_metadatos_exif_dicom: true,
  creado_en: '2026-05-10T09:00:00Z',
  url: 'https://storage.local/caso-demo/eco.png',
  url_expira_en: 600,
};

const CONSENTIMIENTO = {
  id: 'consentimiento-demo',
  caso_id: 'caso-demo',
  base_legal: 'atencion_de_salud',
  version_texto: 'v1',
  otorgado_en: '2026-05-10T09:00:00Z',
  revocado_en: null,
  vigente: true,
};

function responderJson(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function montarApp() {
  return render(
    <MemoryRouter initialEntries={['/medico/pacientes/pac-demo/inferencia']}>
      <Routes>
        <Route path="/medico/pacientes/:id/inferencia" element={<InferenciaPacientePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const RESULTADO = {
  id: 'inferencia-demo',
  imagen_id: 'imagen-demo',
  resultado: 'benigno',
  modelo: { id: 'modelo-demo', nombre: 'Modelo demo', version: '1.0' },
  ancho: 314,
  alto: 402,
  confianza: 0.76,
  creado_en: '2026-03-18T10:20:00Z',
  nodulos: [
    {
      indice: 1,
      clase: 'benigno',
      confianza: 0.8,
      probabilidad_benigno: 0.9,
      probabilidad_maligno: 0.1,
      caja: { x: 78, y: 96, w: 140, h: 143 },
      region_analizada: null,
      pixeles_mascara: null,
      artefactos: { mascara_url: null, mgac_url: null, xml_url: null, superposicion_url: null },
    },
  ],
};

describe('espacio de inferencia del paciente', () => {
  let respuestaPaciente: { status: number; body: unknown };
  let imagenes: unknown[];
  let resultados: unknown[];
  let consentimientos: unknown[];
  let estadoEncolado: string;
  let estadoConsulta: string;
  let errorConsulta: string | null;
  let fallarConsentimientos: boolean;
  let provocarFalloResultados: boolean;
  let fallarResultados: boolean;

  beforeEach(() => {
    vi.restoreAllMocks();
    respuestaPaciente = { status: 200, body: PACIENTE };
    imagenes = [IMAGEN];
    resultados = [RESULTADO];
    consentimientos = [CONSENTIMIENTO];
    estadoEncolado = 'pendiente';
    estadoConsulta = 'completado';
    errorConsulta = null;
    fallarConsentimientos = false;
    provocarFalloResultados = false;
    fallarResultados = false;

    const fetchMock = vi.fn(async (input: unknown) => {
      const url = input instanceof Request ? input.url : String(input);
      const metodo = input instanceof Request ? input.method : 'GET';
      if (url.includes('/casos/') && url.includes('/imagenes')) {
        if (metodo === 'POST') return responderJson(IMAGEN, 201);
        return responderJson({ total: imagenes.length, items: imagenes });
      }
      if (url.endsWith('/decision'))
        return responderJson({ error: { code: 'decision_no_encontrada' } }, 404);
      if (url.includes('/casos/') && url.includes('/inferencias')) {
        if (fallarResultados) return responderJson({ error: {} }, 500);
        return responderJson({ total: resultados.length, items: resultados });
      }
      if (url.includes('/casos/') && url.includes('/consentimientos')) {
        if (fallarConsentimientos) return responderJson({ error: {} }, 500);
        return responderJson({ total: consentimientos.length, items: consentimientos });
      }
      if (url.endsWith('/casos/caso-demo')) return responderJson({ id: 'caso-demo' });
      if (url.endsWith('/trabajos') && metodo === 'POST') {
        return responderJson(
          { id: 'trabajo-demo', tipo: 'inferencia', estado: estadoEncolado, intentos: 0 },
          201,
        );
      }
      if (url.includes('/trabajos/')) {
        if (provocarFalloResultados && estadoConsulta === 'completado') fallarResultados = true;
        return responderJson({
          id: 'trabajo-demo',
          tipo: 'inferencia',
          estado: estadoConsulta,
          intentos: 1,
          max_intentos: 3,
          error_detalle: errorConsulta,
        });
      }
      if (/\/pacientes\/[^/?]+$/.test(url)) {
        return responderJson(respuestaPaciente.body, respuestaPaciente.status);
      }
      return responderJson({});
    });

    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  async function seleccionarPrimera() {
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Análisis de IA' });
    await user.click(await screen.findByRole('button', { name: 'Seleccionar ecografía 1' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeEnabled(),
    );
    return user;
  }

  it('habilita el análisis al elegir la ecografía', async () => {
    montarApp();
    const user = await seleccionarPrimera();

    expect(screen.getByRole('heading', { name: 'Análisis completado' })).toBeInTheDocument();
    expect(
      await screen.findByText('Apoyo a la revisión profesional; no constituye un diagnóstico.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Nódulo 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver informe e historial del caso' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=resultados&inferencia=inferencia-demo',
    );
    const iniciar = screen.getByRole('button', { name: 'Volver a analizar' });
    expect(iniciar).toBeEnabled();
    expect(
      screen.getByRole('img', { name: 'Recurso original de la inferencia' }),
    ).toBeInTheDocument();

    expect(user).toBeDefined();
  });

  it('selecciona sola la única ecografía del caso', async () => {
    montarApp();
    await screen.findByRole('heading', { name: 'Análisis de IA' });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeEnabled(),
    );
  });

  it('mantiene el botón deshabilitado sin una miniatura elegida', async () => {
    imagenes = [IMAGEN, { ...IMAGEN, id: 'imagen-2' }];
    montarApp();
    await screen.findByRole('heading', { name: 'Análisis de IA' });
    await screen.findByRole('button', { name: 'Seleccionar ecografía 1' });

    expect(screen.getByRole('button', { name: 'Analizar ecografía' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Abrir visor' })).toBeDisabled();
  });

  it('distingue el caso sin ecografías y sin inferencias', async () => {
    imagenes = [];
    resultados = [];
    montarApp();

    expect(await screen.findByText('Sin ecografías')).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Resultado del análisis' }),
    ).not.toBeInTheDocument();
  });

  it('reintenta la carga del paciente y conserva el espacio', async () => {
    respuestaPaciente = {
      status: 500,
      body: { error: { code: 'internal_error', message: 'Error de prueba' } },
    };
    const user = userEvent.setup();
    montarApp();

    expect(await screen.findByText('No se pudo cargar el paciente')).toBeInTheDocument();
    respuestaPaciente = { status: 200, body: PACIENTE };
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('heading', { name: 'Análisis completado' })).toBeInTheDocument();
    expect(screen.getByText('PAC-0001')).toBeInTheDocument();
  });

  it('no exige ni muestra el consentimiento para iniciar el análisis', async () => {
    consentimientos = [];
    montarApp();
    await seleccionarPrimera();

    expect(screen.queryByText(/consentimiento/i)).not.toBeInTheDocument();
  });

  it('encola una imagen y muestra el estado real hasta completar', async () => {
    montarApp();
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    expect(await screen.findByText('En cola')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Volver a analizar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Análisis en curso…' })).toBeDisabled();
    expect(
      await screen.findByRole('heading', { name: 'Análisis completado' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Ver informe e historial del caso' }),
    ).toHaveAttribute('href', '/medico/casos/caso-demo?tab=resultados&inferencia=inferencia-demo');
  }, 10000);

  it('bloquea el cambio de caso mientras la inferencia sigue activa', async () => {
    montarApp();
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    expect(await screen.findByText('En cola')).toBeInTheDocument();
    expect(screen.getByLabelText('Caso clínico')).toBeDisabled();
  });

  it('informa si falla la carga de resultados después de completar', async () => {
    montarApp();
    provocarFalloResultados = true;
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    expect(
      await screen.findByText(
        'La inferencia terminó, pero no se pudieron cargar sus resultados.',
        undefined,
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Reintentar carga de resultados' }),
    ).toBeInTheDocument();
  }, 10000);

  it('usa en_proceso de la respuesta inicial sin mantener En cola', async () => {
    montarApp();
    estadoEncolado = 'en_proceso';
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    expect(await screen.findByText('Analizando ecografía')).toBeInTheDocument();
    expect(screen.queryByText('En cola')).not.toBeInTheDocument();
  });

  it('muestra el error confirmado de la imagen', async () => {
    montarApp();
    estadoConsulta = 'error';
    errorConsulta = 'imagen_no_parece_ecografia';
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Volver a analizar' }));

    expect(
      await screen.findByText('No se pudo completar el análisis', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('La imagen no parece una ecografía tiroidea. Selecciona una ecografía.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Resultado anterior de IA' })).toBeInTheDocument();
    expect(
      screen.getByText('El nuevo análisis falló. Este resultado pertenece a un análisis anterior.'),
    ).toBeInTheDocument();
  }, 10000);

  it('no reutiliza el estado completado de una ecografía al elegir otra', async () => {
    imagenes = [IMAGEN, { ...IMAGEN, id: 'imagen-2' }];
    montarApp();
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Volver a analizar' }));
    await waitFor(
      () => expect(screen.getByRole('button', { name: 'Volver a analizar' })).toBeEnabled(),
      { timeout: 5000 },
    );
    await user.click(screen.getByRole('button', { name: 'Seleccionar ecografía 2' }));
    expect(screen.getByRole('button', { name: 'Analizar ecografía' })).toBeEnabled();
    expect(screen.queryByRole('heading', { name: 'Análisis completado' })).not.toBeInTheDocument();
  }, 10000);

  it('mantiene el resultado y el enlace asociados al análisis histórico elegido', async () => {
    resultados = [
      RESULTADO,
      { ...RESULTADO, id: 'inferencia-anterior', creado_en: '2026-03-17T10:20:00Z' },
    ];
    montarApp();
    const user = await seleccionarPrimera();
    await user.selectOptions(
      screen.getByLabelText('Historial de análisis (2)'),
      'inferencia-anterior',
    );
    expect(screen.getByRole('link', { name: 'Ver informe e historial del caso' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=resultados&inferencia=inferencia-anterior',
    );
  });

  it('sube una ecografía desde la franja y confirma la copia saneada', async () => {
    const user = userEvent.setup();
    montarApp();
    await screen.findByRole('heading', { name: 'Análisis de IA' });
    await user.click(await screen.findByRole('button', { name: 'Subir ecografía' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Subir ecografías' });
    await user.upload(
      within(dialogo).getByLabelText(/una o varias ecografías/),
      new File(['contenido sintético'], 'eco.png', { type: 'image/png' }),
    );
    expect(within(dialogo).getByText('eco.png')).toBeInTheDocument();
    await user.click(within(dialogo).getByRole('button', { name: 'Subir ecografía' }));

    expect(await screen.findByText('Ecografía cargada y saneada.')).toBeInTheDocument();
  });
});
