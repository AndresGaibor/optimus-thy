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
    const usuario = userEvent.setup();
    const siete = lienzo.getByRole('button', { name: '7 días' });
    const treinta = lienzo.getByRole('button', { name: '30 días' });
    const noventa = lienzo.getByRole('button', { name: '90 días' });

    await expect(siete).toHaveAttribute('aria-pressed', 'true');
    await usuario.tab();
    await expect(siete).toHaveFocus();
    await usuario.tab();
    await expect(treinta).toHaveFocus();
    await usuario.keyboard('{Enter}');
    await expect(treinta).toHaveAttribute('aria-pressed', 'true');
    await expect(siete).toHaveAttribute('aria-pressed', 'false');
    await expect(noventa).toHaveAttribute('aria-pressed', 'false');
    await expect(treinta).toHaveFocus();

    await usuario.tab();
    await expect(noventa).toHaveFocus();
    await usuario.keyboard(' ');
    await expect(noventa).toHaveAttribute('aria-pressed', 'true');
    await expect(treinta).toHaveAttribute('aria-pressed', 'false');
    await expect(noventa).toHaveFocus();

    await usuario.click(siete);
    await expect(siete).toHaveAttribute('aria-pressed', 'true');
    await expect(siete).toHaveFocus();
    await expect(treinta).toHaveAttribute('aria-pressed', 'false');
    await expect(noventa).toHaveAttribute('aria-pressed', 'false');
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
  render: (args) => <PeriodoInteractivo {...args} />,
  play: async ({ canvasElement }) => {
    const lienzo = within(canvasElement);
    const usuario = userEvent.setup();
    const grafico = lienzo.getByRole('button', { name: 'Gráfico' });
    const tabla = lienzo.getByRole('button', { name: 'Tabla' });

    await expect(grafico).toHaveAttribute('aria-pressed', 'true');
    await usuario.tab();
    await expect(grafico).toHaveFocus();
    await usuario.tab();
    await expect(tabla).toHaveFocus();
    await usuario.keyboard('{Enter}');
    await expect(tabla).toHaveAttribute('aria-pressed', 'true');
    await expect(grafico).toHaveAttribute('aria-pressed', 'false');
    await expect(tabla).toHaveFocus();

    await usuario.tab({ shift: true });
    await expect(grafico).toHaveFocus();
    await usuario.keyboard(' ');
    await expect(grafico).toHaveAttribute('aria-pressed', 'true');
    await expect(tabla).toHaveAttribute('aria-pressed', 'false');
    await expect(grafico).toHaveFocus();

    await usuario.click(tabla);
    await expect(tabla).toHaveAttribute('aria-pressed', 'true');
    await expect(tabla).toHaveFocus();
    await usuario.click(grafico);
    await expect(grafico).toHaveAttribute('aria-pressed', 'true');
    await expect(grafico).toHaveFocus();
  },
};
