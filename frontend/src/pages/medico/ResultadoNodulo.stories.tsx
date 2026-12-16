import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import type { Inferencia } from '../../api/resultados';
import { ResultadoNodulo } from './ResultadoNodulo';

const NODULO = {
  indice: 1,
  clase: 'maligno',
  confianza: 0.91,
  probabilidad_benigno: 0.08,
  probabilidad_maligno: 0.92,
  caja: { x: 10, y: 20, w: 50, h: 60 },
  region_analizada: { xmin: 0, ymin: 0, xmax: 96, ymax: 96 },
  pixeles_mascara: 1234,
  artefactos: {
    mascara_url: null,
    mgac_url: null,
    xml_url: 'https://storage.local/resultado.xml',
    superposicion_url: null,
  },
};

const INFERENCIA: Inferencia = {
  id: 'inferencia-demo',
  imagen_id: 'imagen-demo',
  modelo: { id: 'modelo-demo', nombre: 'Nodo', version: '1.0' },
  resultado: 'maligno',
  confianza: 0.93,
  revisada: false,
  tiempo_ms: 11800,
  ancho: 314,
  alto: 402,
  version_contrato: '1.1',
  huella_modelos: 'a74d',
  umbrales: { max_nodulos: 3 },
  creado_en: '2026-05-10T09:05:00Z',
  nodulos: [NODULO],
};

const meta = {
  title: 'Aplicación/Médico/Resultado por nódulo',
  component: ResultadoNodulo,
  args: {
    inferencia: INFERENCIA,
    nodulo: NODULO,
    indiceSeleccionado: 1,
    onSeleccionarIndice: () => undefined,
  },
  tags: ['ai-generated'],
} satisfies Meta<typeof ResultadoNodulo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Maligno: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Resultado global')).toBeInTheDocument();
    await expect(canvas.getByText('Puntuación de clase benigna')).toBeInTheDocument();
    await expect(canvas.getByText('Puntuación de clase maligna')).toBeInTheDocument();
    await expect(canvas.getByText(/92 \s*%/)).toBeInTheDocument();
    await expect(canvas.queryByRole('meter')).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Detalles técnicos' }));
    const dialogo = await within(canvasElement.ownerDocument.body).findByRole('dialog');
    await expect(within(dialogo).getByText('Puntuación de detección')).toBeInTheDocument();
    await expect(within(dialogo).getByRole('link', { name: /XML/ })).toBeInTheDocument();
  },
};
