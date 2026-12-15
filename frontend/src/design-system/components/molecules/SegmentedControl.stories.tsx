import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { SegmentedControl } from './SegmentedControl';

const PERIODOS = [
  { value: 7, label: '7 días' },
  { value: 30, label: '30 días' },
  { value: 90, label: '90 días' },
] as const;

const meta = {
  title: 'Sistema de diseño/Moléculas/SegmentedControl',
  component: SegmentedControl<number>,
  args: {
    label: 'Período de actividad (datos sintéticos)',
    options: PERIODOS,
    value: 7,
    onChange: () => {},
  },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof SegmentedControl<number>>;

export default meta;

function PeriodoInteractivo(args: ComponentProps<typeof SegmentedControl<number>>) {
  const [valor, setValor] = useState(args.value);
  return <SegmentedControl {...args} value={valor} onChange={setValor} />;
}

export const Periodo: StoryObj<typeof meta> = {
  render: (args) => <PeriodoInteractivo {...args} />,
  play: async ({ canvasElement }) => {
    const lienzo = within(canvasElement);
    await userEvent.click(lienzo.getByRole('button', { name: '30 días' }));
    await expect(lienzo.getByRole('button', { name: '30 días' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(lienzo.getByRole('button', { name: '7 días' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  },
};

export const Vista: StoryObj<typeof meta> = {
  args: {
    label: 'Vista de datos sintéticos',
    options: [
      { value: 1, label: 'Gráfico' },
      { value: 2, label: 'Tabla' },
    ],
    value: 1,
  },
};
