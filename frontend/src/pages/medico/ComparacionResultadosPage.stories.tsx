import { delay, http, HttpResponse } from 'msw';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { within } from 'storybook/test';
import type { ResultadoGuardado } from '../../api/resultados';
import { ComparacionResultadosPage } from './ComparacionResultadosPage';

const SWIN = { id: 'modelo-swin', nombre: 'Swin', version: '1.0' };
const RESNET = { id: 'modelo-resnet', nombre: 'ResNet', version: '2.3' };

const NODULO = {
  indice: 0,
  clase: 'maligno',
  confianza: 0.88,
  probabilidad_benigno: 0.2,
  probabilidad_maligno: 0.9,
  caja: { x: null, y: null, w: null, h: null },
  region_analizada: null,
  pixeles_mascara: null,
  artefactos: {
    mascara_url: null,
    mgac_url: null,
    xml_url: null,
    superposicion_url: null,
  },
};

function inferencia(cambios: Partial<ResultadoGuardado>): ResultadoGuardado {
  return {
    id: 'inf-001',
    imagen_id: 'img-101',
    modelo: SWIN,
    resultado: 'maligno',
    confianza: 0.91,
    revisada: false,
    tiempo_ms: null,
    ancho: null,
    alto: null,
    version_contrato: null,
    huella_modelos: null,
    umbrales: null,
    creado_en: '2026-11-20T10:00:00Z',
    nodulos: [NODULO],
    caso_id: 'caso-001',
    caso_codigo: 'CASO-0001',
    paciente_codigo: 'PAC-0001',
    ...cambios,
  };
}

const ITEMS_CON_COMPARACION = [
  inferencia({ id: 'inf-101-swin', imagen_id: 'img-101', modelo: SWIN }),
  inferencia({
    id: 'inf-101-resnet',
    imagen_id: 'img-101',
    modelo: RESNET,
    resultado: 'benigno',
    confianza: 0.84,
    nodulos: [{ ...NODULO, probabilidad_benigno: 0.82, probabilidad_maligno: 0.18 }],
    creado_en: '2026-11-20T11:00:00Z',
  }),
  inferencia({ id: 'inf-102-swin', imagen_id: 'img-102', modelo: SWIN }),
  inferencia({
    id: 'inf-102-resnet',
    imagen_id: 'img-102',
    modelo: RESNET,
    creado_en: '2026-11-19T09:30:00Z',
  }),
  inferencia({
    id: 'inf-103-swin',
    imagen_id: 'img-103',
    modelo: SWIN,
    resultado: 'sin_nodulo',
    nodulos: [],
    creado_en: '2026-11-18T08:15:00Z',
  }),
];

const responderResultados = (items: ResultadoGuardado[], total = items.length) =>
  http.get(/\/resultados$/, () => HttpResponse.json({ total, items }));

const meta = {
  title: 'Aplicación/Médico/Comparación de resultados',
  component: ComparacionResultadosPage,
  parameters: { router: { initialEntries: ['/medico/comparacion'] } },
  tags: ['ai-generated'],
} satisfies Meta<typeof ComparacionResultadosPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConComparacion: Story = {
  parameters: { msw: { handlers: [responderResultados(ITEMS_CON_COMPARACION)] } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const detalle = await canvas.findByRole('region', { name: 'Imagen img-101' });
    await within(detalle).findByText('Difieren');
    await canvas.findByText(/Se recibieron 5 de 5/);
  },
};

export const SinResultados: Story = {
  parameters: { msw: { handlers: [responderResultados([])] } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Sin resultados para comparar');
  },
};

export const Cargando: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(/\/resultados$/, async () => {
          await delay('infinite');
          return HttpResponse.json({ total: 0, items: [] });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Cargando comparación');
  },
};

export const ConError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(/\/resultados$/, () =>
          HttpResponse.json({ detail: 'Error de prueba' }, { status: 500 }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('No se pudo cargar la comparación');
  },
};
