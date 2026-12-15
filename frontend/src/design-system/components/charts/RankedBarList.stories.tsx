import type { Meta, StoryObj } from '@storybook/react-vite';
import { RankedBarList } from './RankedBarList';

const meta = {
  title: 'Sistema de diseño/Organismos/RankedBarList',
  component: RankedBarList,
  args: {
    label: 'Acciones frecuentes (datos sintéticos)',
    items: [
      { key: 'a', label: 'Inicio de sesión', value: '30', percent: 100 },
      { key: 'b', label: 'Modificación de ficha clínica', value: '16', percent: 53 },
      { key: 'c', label: 'Consulta de imágenes', value: '12', percent: 40 },
    ],
  },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof RankedBarList>;

export default meta;

export const Normal: StoryObj<typeof meta> = {};
export const ConPorcentajeYCodigo: StoryObj<typeof meta> = {
  args: {
    items: [
      {
        key: 'a',
        label: 'Acción no reconocida',
        detail: 'NUEVO.EVENTO_ALFA',
        value: '5',
        secondary: '50 %',
        percent: 100,
      },
      {
        key: 'b',
        label: 'Acción no reconocida',
        detail: 'OTRO.EVENTO_BETA',
        value: '3',
        secondary: '30 %',
        percent: 60,
      },
    ],
  },
};
export const EtiquetasLargas: StoryObj<typeof meta> = {
  args: {
    items: [
      {
        key: 'a',
        label:
          'Actualización de la solicitud de derechos de acceso y rectificación de datos personales',
        value: '120.000',
        secondary: '99,9 %',
        percent: 100,
      },
      { key: 'b', label: 'Consulta', value: '1', secondary: '0,1 %', percent: 1 },
    ],
  },
};
