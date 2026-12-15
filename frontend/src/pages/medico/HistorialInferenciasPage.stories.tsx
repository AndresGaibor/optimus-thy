import { Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { HistorialInferenciasPage } from './HistorialInferenciasPage';

const RESULTADOS = {
  total: 3,
  items: [
    {
      id: 'inf-1',
      imagen_id: 'img-0001-aaaa',
      modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
      resultado: 'maligno',
      confianza: 0.91,
      creado_en: '2026-11-20T14:30:00Z',
      caso_id: 'caso-1',
      caso_codigo: 'CASO-0001',
      paciente_codigo: 'PAC-0001',
      nodulos: [],
    },
    {
      id: 'inf-2',
      imagen_id: 'img-0002-bbbb',
      modelo: { id: 'modelo-2', nombre: 'ResNet', version: '2.3' },
      resultado: 'benigno',
      confianza: 0.84,
      creado_en: '2026-11-19T09:15:00Z',
      caso_id: 'caso-2',
      caso_codigo: 'CASO-0002',
      paciente_codigo: 'PAC-0002',
      nodulos: [],
    },
    {
      id: 'inf-3',
      imagen_id: 'img-0003-cccc',
      modelo: { id: 'modelo-3', nombre: 'Swin', version: 'v3.1' },
      resultado: 'sin_nodulo',
      confianza: null,
      creado_en: '2026-11-18T08:00:00Z',
      caso_id: 'caso-1',
      caso_codigo: 'CASO-0001',
      paciente_codigo: 'PAC-0001',
      nodulos: [],
    },
  ],
};

const INFERENCIAS_CASO = {
  total: 2,
  items: [
    {
      id: 'inf-7',
      imagen_id: 'img-0707-cccc',
      modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
      resultado: 'maligno',
      confianza: 0.88,
      creado_en: '2026-11-21T11:00:00Z',
      nodulos: [],
    },
    {
      id: 'inf-8',
      imagen_id: 'img-0808-dddd',
      modelo: { id: 'modelo-1', nombre: 'Swin', version: '1.0' },
      resultado: 'benigno',
      confianza: 0.73,
      creado_en: '2026-11-17T16:45:00Z',
      nodulos: [],
    },
  ],
};

/** Handlers con el listado institucional sustituido por el estado de la historia. */
const handlersInstitucionales = (respuesta: () => Response | Promise<Response>) => [
  http.get(/\/resultados(?:\?.*)?$/, respuesta),
  ...crearHandlers('ok'),
];

const meta = {
  title: 'Aplicación/Médico/Historial de inferencias',
  component: HistorialInferenciasPage,
  decorators: [
    (Story) => (
      <Routes>
        <Route path="/medico/historial" element={<Story />} />
        <Route path="/medico/casos/:casoId/historial" element={<Story />} />
      </Routes>
    ),
  ],
  parameters: { router: { initialEntries: ['/medico/historial'] } },
  tags: ['ai-generated'],
} satisfies Meta<typeof HistorialInferenciasPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConInferencias: Story = {
  parameters: {
    msw: { handlers: handlersInstitucionales(() => HttpResponse.json(RESULTADOS)) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tabla = await canvas.findByRole('table');
    await within(tabla).findByText('IA: maligno');
    await within(tabla).findAllByText('PAC-0001');
    await within(tabla).findAllByText('CASO-0001');
  },
};

export const SinInferencias: Story = {
  parameters: {
    msw: {
      handlers: handlersInstitucionales(() => HttpResponse.json({ total: 0, items: [] })),
    },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Sin inferencias');
  },
};

export const Cargando: Story = {
  parameters: {
    msw: {
      handlers: handlersInstitucionales(async () => {
        await delay('infinite');
        return HttpResponse.json(RESULTADOS);
      }),
    },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Cargando historial de inferencias');
  },
};

export const ConError: Story = {
  parameters: {
    msw: {
      handlers: handlersInstitucionales(() =>
        HttpResponse.json(
          { error: { code: 'error', message: 'Error de prueba' } },
          { status: 500 },
        ),
      ),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('No se pudieron cargar las inferencias');
    await canvas.findByRole('button', { name: 'Reintentar' });
  },
};

export const PorCaso: Story = {
  parameters: {
    router: { initialEntries: ['/medico/casos/caso-1/historial'] },
    msw: {
      handlers: [
        http.get(/\/casos\/caso-1\/inferencias(?:\?.*)?$/, () =>
          HttpResponse.json(INFERENCIAS_CASO),
        ),
        ...crearHandlers('ok'),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Consulta las inferencias registradas para este caso clínico.');
    const tabla = await canvas.findByRole('table');
    await within(tabla).findByText('IA: maligno');
    await canvas.findByRole('link', { name: 'Volver al caso' });
  },
};
