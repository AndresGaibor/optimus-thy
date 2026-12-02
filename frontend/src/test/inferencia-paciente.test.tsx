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
    resultados = [{ id: 'inferencia-demo', imagen_id: 'imagen-demo' }];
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
    await screen.findByRole('heading', { name: 'Inferencia de IA' });
    await user.click(await screen.findByRole('button', { name: 'Seleccionar ecografía 1' }));
    await screen.findByText('Vigente');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Iniciar análisis' })).toBeEnabled(),
    );
    return user;
  }

  it('exige una selección explícita antes de habilitar el análisis', async () => {
    montarApp();
    const user = await seleccionarPrimera();

    expect(screen.getByText('Preparar análisis')).toBeInTheDocument();
    expect(screen.getByText('Resultado de IA: apoyo, no diagnóstico')).toBeInTheDocument();
    expect(await screen.findByText('1 inferencia cargada.')).toBeInTheDocument();
    const iniciar = screen.getByRole('button', { name: 'Iniciar análisis' });
    expect(iniciar).toBeEnabled();
    expect(screen.getByRole('img', { name: 'Ecografía seleccionada PNG' })).toBeInTheDocument();

    expect(screen.queryByText(/Nódulo 1/)).not.toBeInTheDocument();
    expect(user).toBeDefined();
  });

  it('mantiene el botón deshabilitado sin una miniatura elegida', async () => {
    montarApp();
    await screen.findByRole('heading', { name: 'Inferencia de IA' });
    await screen.findByRole('button', { name: 'Seleccionar ecografía 1' });

    expect(screen.getByRole('button', { name: 'Iniciar análisis' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Abrir visor' })).toBeDisabled();
  });

  it('distingue el caso sin ecografías y sin inferencias', async () => {
    imagenes = [];
    resultados = [];
    montarApp();

    expect(await screen.findByText('Sin ecografías')).toBeInTheDocument();
    expect(await screen.findByText('Sin inferencias cargadas.')).toBeInTheDocument();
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

    expect(await screen.findByText('Preparar análisis')).toBeInTheDocument();
    expect(screen.getByText('PAC-0001')).toBeInTheDocument();
  });

  it('bloquea el análisis con consentimiento no vigente sin culpar a una ausencia', async () => {
    consentimientos = [];
    montarApp();
    await screen.findByRole('heading', { name: 'Inferencia de IA' });

    expect(await screen.findByText('No vigente')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Seleccionar ecografía 1' });
    expect(screen.getByRole('button', { name: 'Iniciar análisis' })).toBeDisabled();
    expect(screen.getByText(/No hay consentimiento vigente/)).toBeInTheDocument();
    expect(screen.queryByText(/Falta el consentimiento/)).not.toBeInTheDocument();
  });

  it('encola una imagen y muestra el estado real hasta completar', async () => {
    montarApp();
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Iniciar análisis' }));

    expect(await screen.findByText('Inferencia en cola')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Iniciar análisis' })).not.toBeInTheDocument();
    expect(
      await screen.findByText('Inferencia completada', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver resultados' })).toHaveAttribute(
      'href',
      '/medico/casos/caso-demo?tab=resultados',
    );
    expect(await screen.findByText('1 inferencia cargada.')).toBeInTheDocument();
  }, 10000);

  it('bloquea el cambio de caso mientras la inferencia sigue activa', async () => {
    montarApp();
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Iniciar análisis' }));

    expect(await screen.findByText('Inferencia en cola')).toBeInTheDocument();
    expect(screen.getByLabelText('Caso clínico')).toBeDisabled();
  });

  it('distingue un consentimiento no verificable de uno ausente', async () => {
    fallarConsentimientos = true;
    montarApp();
    await screen.findByRole('heading', { name: 'Inferencia de IA' });

    expect((await screen.findAllByText('Sin verificar')).length).toBeGreaterThan(0);
    expect(screen.getByText(/No verificable/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar análisis' })).toBeDisabled();
  });

  it('informa si falla la carga de resultados después de completar', async () => {
    montarApp();
    provocarFalloResultados = true;
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Iniciar análisis' }));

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
    await user.click(screen.getByRole('button', { name: 'Iniciar análisis' }));

    expect(await screen.findByText('Analizando ecografía')).toBeInTheDocument();
    expect(screen.queryByText('Inferencia en cola')).not.toBeInTheDocument();
  });

  it('muestra el error confirmado de la imagen', async () => {
    montarApp();
    estadoConsulta = 'error';
    errorConsulta = 'imagen_no_parece_ecografia';
    const user = await seleccionarPrimera();
    await user.click(screen.getByRole('button', { name: 'Iniciar análisis' }));

    expect(
      await screen.findByText('Error confirmado', undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('La imagen no parece una ecografía tiroidea. Selecciona una ecografía.'),
    ).toBeInTheDocument();
  }, 10000);

  it('sube una ecografía desde la franja y confirma la copia saneada', async () => {
    const user = userEvent.setup();
    montarApp();
    await screen.findByRole('heading', { name: 'Inferencia de IA' });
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
