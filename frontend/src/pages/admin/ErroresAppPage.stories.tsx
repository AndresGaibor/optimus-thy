import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { ErroresAppPage } from './ErroresAppPage';

const meta = {
  title: 'Aplicación/Administrador/Errores',
  component: ErroresAppPage,
  tags: ['ai-generated'],
} satisfies Meta<typeof ErroresAppPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConErrores: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('table', { name: 'Errores de la aplicación' }, { timeout: 8000 });
    await expect(
      canvas.getByText("No se pudo leer la propiedad 'resultado' de undefined"),
    ).toBeInTheDocument();
    await expect(canvas.getAllByText('Pendiente').length).toBeGreaterThan(0);
    await expect(canvas.getByText('ChunkLoadError')).toBeInTheDocument();
  },
};

export const ConDetalleAbierto: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('table', { name: 'Errores de la aplicación' }, { timeout: 8000 });
    const [boton] = canvas.getAllByRole('button', { name: /Ver detalle de/i });
    if (!boton) throw new Error('sin errores');
    await userEvent.click(boton);
    const panel = await screen.findByRole('dialog', { name: /Detalle de/i });
    await expect(await within(panel).findByText('Traza')).toBeVisible();
    await expect(await within(panel).findByText(/ResultadoNodulo/)).toBeVisible();
    await userEvent.click(
      await within(panel).findByRole('button', { name: 'Marcar como resuelto' }),
    );
    await expect(await within(panel).findByText('Error resuelto')).toBeVisible();
    await expect(within(panel).queryByRole('button', { name: 'Marcar como resuelto' })).toBeNull();
  },
};

export const SinErrores: Story = {
  parameters: { msw: { handlers: crearHandlers('vacio') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Sin errores registrados');
  },
};

export const Cargando: Story = {
  parameters: { msw: { handlers: crearHandlers('cargando') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Cargando errores…');
  },
};

export const ConError: Story = {
  parameters: { msw: { handlers: crearHandlers('error') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('No se pudieron cargar los errores');
  },
};
