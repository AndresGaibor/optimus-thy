import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { fechaHora } from '../../lib/fecha';
import { AuditoriaPage } from './AuditoriaPage';

const meta = {
  title: 'Aplicación/Administrador/Auditoría (HU-020)',
  component: AuditoriaPage,
  parameters: {
    router: { initialEntries: ['/administrador/auditoria'] },
  },
  tags: ['ai-generated'],
} satisfies Meta<typeof AuditoriaPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConEventos: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('table', { name: 'Eventos de auditoría' }, { timeout: 8000 });
    await expect(canvas.getAllByText('Sesión iniciada').length).toBeGreaterThan(0);
    await expect(canvas.getByRole('columnheader', { name: /fecha y hora/i })).toBeInTheDocument();
    await expect(canvas.getByRole('columnheader', { name: /acciones/i })).toBeInTheDocument();
    const primeraFila = canvas.getAllByRole('row')[1];
    await expect(primeraFila).toHaveTextContent(fechaHora('2026-06-10T15:18:00Z') ?? '');
    await expect(primeraFila).toHaveTextContent('ana.garcia@example.test');
    await expect(canvas.queryAllByText('AUTH.SESSION_START')).toHaveLength(0);
  },
};

export const ConDetalleAbierto: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('table', { name: 'Eventos de auditoría' }, { timeout: 8000 });
    const [primero] = canvas.getAllByRole('button', { name: /ver detalle de «sesión iniciada»/i });
    if (!primero) throw new Error('sin eventos');
    await userEvent.click(primero);
    const panel = await screen.findByRole('dialog', { name: /sesión iniciada/i });
    await expect(within(panel).getByText('AUTH.SESSION_START')).not.toBeVisible();
    await userEvent.click(within(panel).getByText('Detalles técnicos'));
    await expect(within(panel).getByText('AUTH.SESSION_START')).toBeVisible();
    await expect(within(panel).getByText('Rol registrado en el evento')).toBeVisible();
    await expect(within(panel).getByText(fechaHora('2026-06-10T14:32:00Z') ?? '')).toBeVisible();
  },
};

export const ConCambioDeFicha: Story = {
  parameters: { msw: { handlers: crearHandlers('cambio') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('table', { name: 'Eventos de auditoría' }, { timeout: 8000 });
    const [boton] = canvas.getAllByRole('button', {
      name: /ver detalle de «modificó una ficha clínica»/i,
    });
    if (!boton) throw new Error('sin evento de ficha');
    await userEvent.click(boton);
    const panel = await screen.findByRole('dialog', { name: /modificó una ficha clínica/i });
    await expect(within(panel).getByText('PAC-0002 · CAS-2026-0042')).toBeVisible();
    await expect(await within(panel).findByText('1.20', {}, { timeout: 8000 })).toBeVisible();
    await expect(within(panel).getByText('2.40')).toBeVisible();
  },
};

export const SinEventos: Story = {
  parameters: { msw: { handlers: crearHandlers('vacio') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Sin eventos');
  },
};

export const Cargando: Story = {
  parameters: { msw: { handlers: crearHandlers('cargando') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Cargando bitácora');
  },
};

export const ConError: Story = {
  parameters: { msw: { handlers: crearHandlers('error') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText(/No se pudo cargar la bitácora/);
  },
};
