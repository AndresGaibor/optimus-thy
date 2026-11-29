import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { useConShell } from '../../screens/shared/shell';
import { SessionProvider } from '../../session/SessionContext';
import { UsuariosPage } from './UsuariosPage';

function MarcoPagina({ children }: { children: ReactNode }) {
  const conShell = useConShell();
  if (conShell) return <>{children}</>;
  return <div className="mx-auto w-full max-w-(--content-max-width) p-4 lg:p-6">{children}</div>;
}

const meta = {
  title: 'Aplicación/Administrador/Gestión de usuarios (HU-010)',
  component: UsuariosPage,
  parameters: {
    router: { initialEntries: ['/administrador/usuarios'] },
  },
  decorators: [
    (Story) => (
      <SessionProvider>
        <MarcoPagina>
          <Story />
        </MarcoPagina>
      </SessionProvider>
    ),
  ],
  tags: ['ai-generated'],
} satisfies Meta<typeof UsuariosPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConUsuarios: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('ana.garcia@example.test');
  },
};

export const AccionesVisibles: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('ana.garcia@example.test');
    await expect(canvas.getByRole('button', { name: /editar usuario ana\.garcia/i })).toBeVisible();
    const acciones = canvas.getByRole('button', { name: /acciones de ana\.garcia/i });
    await expect(acciones).toBeVisible();
    await userEvent.setup().click(acciones);
    const menu = within(canvasElement.ownerDocument.body);
    await expect(menu.getByRole('menuitem', { name: /gestionar roles de ana/i })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: /copiar correo de ana/i })).toBeVisible();
    await expect(
      menu.getByRole('menuitem', { name: /desactivar usuario ana\.garcia/i }),
    ).toBeVisible();
  },
};

export const OrdenadoPorNombre: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('ana.garcia@example.test');
    const usuario = userEvent.setup();
    await usuario.click(canvas.getByRole('button', { name: /ordenar por usuario/i }));
    const cabecera = await canvas.findByRole('columnheader', { name: /usuario/i });
    await expect(cabecera).toHaveAttribute('aria-sort', 'ascending');
  },
};

export const SinUsuarios: Story = {
  parameters: { msw: { handlers: crearHandlers('vacio') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Sin usuarios');
  },
};

export const ErrorDeCarga: Story = {
  parameters: { msw: { handlers: crearHandlers('error') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Error');
    await expect(canvas.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  },
};

export const Cargando: Story = {
  parameters: { msw: { handlers: crearHandlers('cargando') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByLabelText('Cargando usuarios');
  },
};
