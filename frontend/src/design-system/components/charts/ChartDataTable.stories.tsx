import type { Meta, StoryObj } from '@storybook/react-vite';
import { ChartDataTable } from './ChartDataTable';

const meta = {
  title: 'Sistema de diseño/Organismos/ChartDataTable',
  component: ChartDataTable,
  args: {
    caption: 'Eventos por día, datos sintéticos',
    columns: [
      { key: 'fecha', label: 'Fecha' },
      { key: 'eventos', label: 'Eventos', align: 'right' },
    ],
    rows: [
      { key: '1', cells: ['lun 9 dic', '12'] },
      { key: '2', cells: ['mar 10 dic', '8'] },
      { key: '3', cells: ['mié 11 dic (en curso)', '4'], emphasized: true },
    ],
  },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof ChartDataTable>;

export default meta;

export const Normal: StoryObj<typeof meta> = {};
export const NoventaFilas: StoryObj<typeof meta> = {
  args: {
    rows: Array.from({ length: 90 }, (_, i) => ({
      key: String(i),
      cells: [`Día ${i + 1}`, String((i * 7) % 23)],
    })),
  },
};
