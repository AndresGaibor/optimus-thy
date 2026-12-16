import { Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { InferenciaPacientePage } from './InferenciaPacientePage';

const CASO = {
  id: 'caso-demo',
  codigo: 'CASO-0001',
  paciente_id: 'pac-demo',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-05-10T09:00:00Z',
};

const CASO_ANTERIOR = {
  id: 'caso-demo-anterior',
  codigo: 'CASO-0000',
  paciente_id: 'pac-demo',
  paciente_codigo: 'PAC-0001',
  creado_en: '2026-04-10T09:00:00Z',
};

const PACIENTE = {
  id: 'pac-demo',
  codigo: 'PAC-0001',
  creado_en: '2026-03-10T10:15:00Z',
  total_casos: 2,
  casos: [CASO_ANTERIOR, CASO],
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

const NODULO = {
  indice: 1,
  clase: 'benigno',
  confianza: 0.87,
  probabilidad_benigno: 0.91,
  probabilidad_maligno: 0.09,
  caja: { x: 78, y: 96, w: 140, h: 143 },
  region_analizada: { xmin: 64, ymin: 82, xmax: 232, ymax: 253 },
  pixeles_mascara: 8178,
  artefactos: {
    mascara_url: 'https://storage.local/mascara.png',
    mgac_url: 'https://storage.local/mgac.png',
    xml_url: 'https://storage.local/resultado.xml',
    superposicion_url: 'https://storage.local/superposicion.png',
  },
};

const INFERENCIA = {
  id: 'inferencia-demo',
  imagen_id: 'imagen-demo',
  modelo: { id: 'modelo-demo', nombre: 'Nodo', version: '1.0' },
  resultado: 'benigno',
  confianza: 0.93,
  tiempo_ms: 11800,
  ancho: 314,
  alto: 402,
  version_contrato: '1.1',
  huella_modelos: 'a74d',
  umbrales: { max_nodulos: 3 },
  creado_en: '2026-05-10T09:05:00Z',
  nodulos: [NODULO],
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

const meta = {
  title: 'Aplicación/Médico/Inferencia del paciente',
  component: InferenciaPacientePage,
  decorators: [
    (Story) => (
      <Routes>
        <Route path="/medico/inferencia" element={<Story />} />
        <Route path="/medico/pacientes/:id/inferencia" element={<Story />} />
      </Routes>
    ),
  ],
  parameters: {
    router: { initialEntries: ['/medico/pacientes/pac-demo/inferencia?caso=caso-demo'] },
  },
  tags: ['ai-generated'],
} satisfies Meta<typeof InferenciaPacientePage>;

export default meta;
type Story = StoryObj<typeof meta>;

interface OpcionesInferencia {
  conResultados?: boolean;
  sinCasos?: boolean;
  sinConsentimiento?: boolean;
}

const handlersInferencia = (
  estado: 'lista' | 'vacio' | 'error',
  opciones: OpcionesInferencia = {},
) => [
  ...crearHandlers('ok'),
  http.get(/\/pacientes\/[^/]+$/, () => {
    if (estado === 'error') {
      return HttpResponse.json(
        { error: { code: 'internal_error', message: 'Error de prueba' } },
        { status: 500 },
      );
    }
    return HttpResponse.json({
      ...PACIENTE,
      total_casos: opciones.sinCasos ? 0 : PACIENTE.casos.length,
      casos: opciones.sinCasos ? [] : PACIENTE.casos,
    });
  }),
  http.get(/\/casos\/[^/]+$/, () =>
    HttpResponse.json({
      ...CASO,
      tiene_ficha: false,
      documentos: 0,
      imagenes: 1,
      consentimientos: 1,
    }),
  ),
  http.get(/\/casos\/[^/]+\/inferencias\/[^/]+\/decision$/, () =>
    HttpResponse.json(
      { error: { code: 'decision_no_encontrada', message: 'Sin conclusión registrada.' } },
      { status: 404 },
    ),
  ),
  http.get(/\/casos\/[^/]+\/imagenes$/, () =>
    estado === 'vacio'
      ? HttpResponse.json({ total: 0, items: [] })
      : HttpResponse.json({ total: 1, items: [IMAGEN] }),
  ),
  http.get(/\/casos\/[^/]+\/inferencias$/, () => {
    if (estado === 'vacio' || opciones.conResultados === false) {
      return HttpResponse.json({ total: 0, items: [] });
    }
    return HttpResponse.json({ total: 1, items: [INFERENCIA] });
  }),
  http.get(/\/casos\/[^/]+\/consentimientos$/, () =>
    HttpResponse.json({
      total: opciones.sinConsentimiento ? 0 : 1,
      items: opciones.sinConsentimiento ? [] : [CONSENTIMIENTO],
    }),
  ),
];

export const ConResultados: Story = {
  parameters: { msw: { handlers: handlersInferencia('lista') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('heading', { name: 'Análisis de IA' });
    await expect(await canvas.findByText('Resultado global')).toBeInTheDocument();
    await expect((await canvas.findAllByText('Benigno')).length).toBeGreaterThan(0);
    await expect(await canvas.findByRole('button', { name: 'Nuevo análisis' })).toBeEnabled();
  },
};

export const SinEcografias: Story = {
  parameters: {
    msw: { handlers: handlersInferencia('vacio', { conResultados: false }) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Este caso todavía no tiene ecografías');
    await expect(
      canvas.getByText('Sube una ecografía PNG o JPEG para poder analizarla.'),
    ).toBeInTheDocument();
  },
};

export const SinCasos: Story = {
  parameters: {
    router: { initialEntries: ['/medico/pacientes/pac-demo/inferencia'] },
    msw: { handlers: handlersInferencia('lista', { sinCasos: true }) },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Este paciente todavía no tiene casos');
  },
};

export const SinConsentimiento: Story = {
  parameters: {
    msw: {
      handlers: handlersInferencia('lista', { conResultados: false, sinConsentimiento: true }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/Ecografía 1 de 1/);
    const boton = canvas.getByRole('button', { name: 'Analizar ecografía' });
    for (let intento = 0; intento < 60 && boton.hasAttribute('disabled'); intento += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
    }
    await expect(boton).toBeEnabled();
    await expect(canvas.getByRole('link', { name: 'Volver al caso' })).toBeInTheDocument();
  },
};

export const ErrorDeCarga: Story = {
  parameters: { msw: { handlers: handlersInferencia('error') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('No se pudo cargar el paciente');
    await expect(canvas.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  },
};

export const Cargando: Story = {
  parameters: {
    msw: {
      handlers: [
        ...crearHandlers('ok'),
        http.get(/\/pacientes\/[^/]+$/, async () => {
          await delay('infinite');
          return HttpResponse.json(PACIENTE);
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('status');
  },
};

export const SeleccionPaciente: Story = {
  parameters: {
    router: { initialEntries: ['/medico/inferencia'] },
    msw: { handlers: crearHandlers('ok') },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('heading', { name: 'Análisis de IA' });
    await canvas.findByText('PAC-0001');
    await expect(canvas.getByRole('button', { name: 'Abrir análisis de PAC-0001' })).toBeEnabled();
  },
};
