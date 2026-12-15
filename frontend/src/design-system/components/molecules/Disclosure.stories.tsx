import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Disclosure } from './Disclosure';

const meta = {
  title: 'Sistema de diseño/Moléculas/Disclosure',
  component: Disclosure,
  args: {
    title: 'Detalles técnicos',
    children: (
      <p className="px-3 py-2 text-small text-muted-foreground">
        Contenido sintético que solo ilustra el componente.
      </p>
    ),
  },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof Disclosure>;

export default meta;

export const Cerrado: StoryObj<typeof meta> = {};
export const Abierto: StoryObj<typeof meta> = { args: { defaultOpen: true } };
export const TituloLargo: StoryObj<typeof meta> = {
  args: {
    title:
      'Detalles técnicos con un título intencionalmente largo para comprobar que el texto se envuelve y el chevron conserva su tamaño',
  },
};
export const Abrir: StoryObj<typeof meta> = {
  play: async ({ canvasElement }) => {
    const resumen = within(canvasElement).getByText('Detalles técnicos');
    const detalle = resumen.closest('details');
    await expect(detalle).not.toHaveAttribute('open');
    await userEvent.click(resumen);
    await expect(detalle).toHaveAttribute('open');
  },
};
