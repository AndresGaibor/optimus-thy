import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InferenciaPacientePage } from '../pages/medico/InferenciaPacientePage';

vi.mock('../session/SessionContext', () => ({
  usePermisosSesion: () => ['imagen.cargar', 'imagen.leer', 'inferencia.ejecutar'],
  useSession: () => ({ permisos: ['imagen.cargar', 'imagen.leer', 'inferencia.ejecutar'] }),
  useSesionOpcional: () => ({
    usuario: { id: 'demo' },
    roles: ['doctor'],
    rolActivo: 'doctor',
    permisos: [],
    segundosParaExpirar: null,
  }),
}));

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

function montarApp(ruta = '/medico/pacientes/pac-demo/inferencia') {
  function Ubicacion() {
    const location = useLocation();
    return <output aria-label="Ubicación actual">{location.pathname + location.search}</output>;
  }

  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <>
        <Ubicacion />
        <Routes>
          <Route path="/medico/pacientes/:id/inferencia" element={<InferenciaPacientePage />} />
        </Routes>
      </>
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

const RESULTADO_NUEVO = {
  ...RESULTADO,
  id: 'inferencia-nueva',
  creado_en: '2026-03-19T10:20:00Z',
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
  let resultadoNuevoCreado: boolean;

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
    resultadoNuevoCreado = false;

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
          {
            id: 'trabajo-demo',
            tipo: 'inferencia',
            estado: estadoEncolado,
            inferencia_id: null,
            intentos: 0,
          },
          201,
        );
      }
      if (url.includes('/trabajos/')) {
        if (provocarFalloResultados && estadoConsulta === 'completado') fallarResultados = true;
        if (estadoConsulta === 'completado' && !resultadoNuevoCreado) {
          resultadoNuevoCreado = true;
          resultados = [RESULTADO_NUEVO, ...resultados];
        }
        return responderJson({
          id: 'trabajo-demo',
          tipo: 'inferencia',
          estado: estadoConsulta,
          inferencia_id: estadoConsulta === 'completado' ? RESULTADO_NUEVO.id : null,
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
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeEnabled(),
    );
    return user;
  }

  async function iniciarNuevoAnalisis(user: UserEvent) {
    await user.click(screen.getByRole('button', { name: 'Nuevo análisis' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Iniciar nuevo análisis' });
    await user.click(within(dialogo).getByRole('button', { name: 'Iniciar nuevo análisis' }));
  }

  it('muestra el resultado verificado con la clasificación y puntuaciones canónicas', async () => {
    montarApp();
    const user = await seleccionarPrimera();

    expect(screen.getByRole('heading', { name: 'Resultado de IA' })).toBeInTheDocument();
    expect(screen.getByText('Resultado global')).toBeInTheDocument();
    expect(screen.getByText(/Puntuación global:/)).toBeInTheDocument();
    expect(screen.getAllByText('Benigno').length).toBeGreaterThan(0);
    expect(screen.getByText('Puntuación de clase benigna')).toBeInTheDocument();
    expect(screen.getByText('Puntuación de clase maligna')).toBeInTheDocument();
    expect(screen.getByText(/Paciente PAC-0001 · Caso CASO-0001/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver informe e historial' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=resultados&inferencia=inferencia-demo',
    );
    expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeEnabled();
    expect(screen.getByRole('img', { name: 'Ecografía original' })).toBeInTheDocument();

    expect(user).toBeDefined();
  });

  it('selecciona sola la única ecografía del caso sin miniatura redundante', async () => {
    montarApp();
    await screen.findByRole('heading', { name: 'Análisis de IA' });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeEnabled(),
    );
    expect(screen.queryByRole('button', { name: /Seleccionar ecografía/ })).not.toBeInTheDocument();
  });

  it('exige elegir explícitamente entre varios casos', async () => {
    respuestaPaciente = {
      status: 200,
      body: {
        ...PACIENTE,
        casos: [
          ...PACIENTE.casos,
          {
            id: 'caso-2',
            codigo: 'CASO-0002',
            paciente_id: 'pac-demo',
            paciente_codigo: 'PAC-0001',
            creado_en: '2026-05-12T09:00:00Z',
          },
        ],
      },
    };
    montarApp();

    expect(
      await screen.findByRole('heading', { name: 'Selecciona el caso clínico' }),
    ).toBeInTheDocument();
    expect(screen.getByText('CASO-0001')).toBeInTheDocument();
    expect(screen.getByText('CASO-0002')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Analizar ecografía' })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /CASO-0001/ }));
    await user.click(screen.getByRole('button', { name: 'Abrir caso seleccionado' }));
    expect(await screen.findByText(/Paciente PAC-0001 · Caso CASO-0001/)).toBeInTheDocument();
    expect(screen.getByLabelText('Caso clínico')).toHaveValue('caso-demo');
    expect(screen.getByRole('option', { name: /CASO-0001/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Ubicación actual')).toHaveTextContent('?caso=caso-demo');
    const solicitudesPaciente = vi.mocked(globalThis.fetch).mock.calls.filter(([input]) => {
      const url = input instanceof Request ? input.url : String(input);
      return url.endsWith('/pacientes/pac-demo');
    });
    expect(solicitudesPaciente).toHaveLength(1);
  });

  it('no sustituye un deep link inválido por otro caso', async () => {
    montarApp('/medico/pacientes/pac-demo/inferencia?caso=ajeno');

    expect(await screen.findByRole('alert')).toHaveTextContent(/no pertenece a este paciente/i);
    expect(screen.getByRole('heading', { name: 'Selecciona el caso clínico' })).toBeInTheDocument();
    expect(screen.getByLabelText('Ubicación actual')).toHaveTextContent('caso=ajeno');
    expect(screen.queryByRole('button', { name: 'Analizar ecografía' })).not.toBeInTheDocument();
  });

  it('mantiene el análisis deshabilitado sin una imagen elegida', async () => {
    imagenes = [IMAGEN, { ...IMAGEN, id: 'imagen-2' }];
    montarApp();
    await screen.findByRole('heading', { name: 'Análisis de IA' });
    await screen.findByRole('button', { name: 'Seleccionar ecografía 1' });

    expect(screen.getByRole('button', { name: 'Analizar ecografía' })).toBeDisabled();
    expect(screen.queryByRole('heading', { name: 'Resultado de IA' })).not.toBeInTheDocument();
    expect(screen.getAllByText(/Elige una ecografía/).length).toBeGreaterThan(0);
  });

  it('distingue el caso sin ecografías y sin inferencias', async () => {
    imagenes = [];
    resultados = [];
    montarApp();

    expect(await screen.findByText('Este caso todavía no tiene ecografías')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resultado de IA' })).not.toBeInTheDocument();
  });

  it('informa que la sesión expiró ante una respuesta 401', async () => {
    respuestaPaciente = {
      status: 401,
      body: { error: { code: 'no_autenticado', message: 'mensaje interno' } },
    };
    montarApp();

    expect(await screen.findByRole('alert')).toHaveTextContent('Tu sesión ha expirado.');
    expect(screen.queryByText('mensaje interno')).not.toBeInTheDocument();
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

    expect(await screen.findByRole('heading', { name: 'Resultado de IA' })).toBeInTheDocument();
    expect(screen.getByText(/Paciente PAC-0001 · Caso CASO-0001/)).toBeInTheDocument();
  });

  it('no exige ni muestra el consentimiento para iniciar el análisis', async () => {
    consentimientos = [];
    montarApp();
    await seleccionarPrimera();

    expect(screen.queryByText(/consentimiento/i)).not.toBeInTheDocument();
  });

  it('encola una imagen y muestra el estado real hasta completar el trabajo correlacionado', async () => {
    montarApp();
    const user = await seleccionarPrimera();
    await iniciarNuevoAnalisis(user);

    expect(await screen.findByText('Análisis en espera')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeDisabled();
    await waitFor(
      () =>
        expect(screen.getByRole('link', { name: 'Ver informe e historial' })).toHaveAttribute(
          'href',
          '/medico/casos/caso-demo?tab=resultados&inferencia=inferencia-nueva',
        ),
      { timeout: 5000 },
    );
  }, 10000);

  it('bloquea el cambio de caso mientras la inferencia sigue activa', async () => {
    respuestaPaciente = {
      status: 200,
      body: {
        ...PACIENTE,
        casos: [
          ...PACIENTE.casos,
          {
            id: 'caso-2',
            codigo: 'CASO-0002',
            paciente_id: 'pac-demo',
            paciente_codigo: 'PAC-0001',
            creado_en: '2026-05-12T09:00:00Z',
          },
        ],
      },
    };
    montarApp('/medico/pacientes/pac-demo/inferencia?caso=caso-demo');
    const user = await seleccionarPrimera();
    await iniciarNuevoAnalisis(user);

    expect(await screen.findByText('Análisis en espera')).toBeInTheDocument();
    expect(screen.getByLabelText('Caso clínico')).toBeDisabled();
  });

  it('informa si falla la carga de resultados después de completar', async () => {
    montarApp();
    provocarFalloResultados = true;
    const user = await seleccionarPrimera();
    await iniciarNuevoAnalisis(user);

    expect(
      await screen.findByText('No se pudieron cargar los resultados.', undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cargar resultado' })).toBeInTheDocument();
    expect(screen.getByText(/Resultado no verificable/)).toBeInTheDocument();
  }, 10000);

  it('usa en_proceso de la respuesta inicial sin mantener el estado en espera', async () => {
    montarApp();
    estadoEncolado = 'en_proceso';
    const user = await seleccionarPrimera();
    await iniciarNuevoAnalisis(user);

    expect(await screen.findByText('Análisis en curso')).toBeInTheDocument();
    expect(screen.queryByText('Análisis en espera')).not.toBeInTheDocument();
  });

  it('muestra el error confirmado de la imagen y conserva el resultado anterior como histórico', async () => {
    montarApp();
    estadoConsulta = 'error';
    errorConsulta = 'imagen_no_parece_ecografia';
    const user = await seleccionarPrimera();
    await iniciarNuevoAnalisis(user);

    expect(
      await screen.findByText('El nuevo análisis no se completó', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('La imagen no parece una ecografía tiroidea. Selecciona una ecografía.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Análisis anterior')).toBeInTheDocument();
    expect(
      screen.getByText('El nuevo análisis falló. Este resultado pertenece a un análisis anterior.'),
    ).toBeInTheDocument();
  }, 10000);

  it('no reutiliza el resultado de una ecografía al elegir otra', async () => {
    imagenes = [IMAGEN, { ...IMAGEN, id: 'imagen-2' }];
    montarApp();
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Análisis de IA' });
    await user.click(await screen.findByRole('button', { name: 'Seleccionar ecografía 1' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeEnabled(),
    );
    await iniciarNuevoAnalisis(user);
    await waitFor(
      () => expect(screen.getByRole('button', { name: 'Nuevo análisis' })).toBeEnabled(),
      { timeout: 5000 },
    );
    await user.click(screen.getByRole('button', { name: 'Seleccionar ecografía 2' }));
    expect(screen.getByRole('button', { name: 'Analizar ecografía' })).toBeEnabled();
    expect(screen.queryByRole('heading', { name: 'Resultado de IA' })).not.toBeInTheDocument();
  }, 10000);

  it('mantiene el resultado y el enlace asociados al análisis histórico elegido', async () => {
    resultados = [
      RESULTADO,
      { ...RESULTADO, id: 'inferencia-anterior', creado_en: '2026-03-17T10:20:00Z' },
    ];
    montarApp();
    const user = await seleccionarPrimera();
    await user.selectOptions(screen.getByLabelText('Historial de análisis'), 'inferencia-anterior');
    expect(screen.getByRole('link', { name: 'Ver informe e historial' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=resultados&inferencia=inferencia-anterior',
    );
  });

  it('selecciona exactamente la ecografía indicada en la URL sin iniciar trabajo', async () => {
    imagenes = [IMAGEN, { ...IMAGEN, id: 'imagen-2' }];
    montarApp('/medico/pacientes/pac-demo/inferencia?caso=caso-demo&imagen=imagen-2');

    expect(await screen.findByText('Ecografía 2 de 2 · PNG')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Analizar ecografía' })).toBeEnabled();
    expect(screen.getByLabelText('Ubicación actual')).toHaveTextContent('imagen=imagen-2');
    expect(screen.getByRole('button', { name: 'Seleccionar ecografía 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('no sustituye una ecografía solicitada ausente por otra', async () => {
    imagenes = [IMAGEN, { ...IMAGEN, id: 'imagen-2' }];
    montarApp('/medico/pacientes/pac-demo/inferencia?caso=caso-demo&imagen=ajena');

    expect(await screen.findByText('Ecografía solicitada no disponible')).toBeInTheDocument();
    expect(screen.queryByText(/Ecografía 1 de 2 ·/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Analizar ecografía' })).toBeDisabled();
    expect(screen.getByLabelText('Ubicación actual')).toHaveTextContent('imagen=ajena');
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
