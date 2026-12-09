import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { SessionProvider } from '../../session/SessionContext';
import { InstitucionesPage } from './InstitucionesPage';

const meta = {
  title: 'Aplicación/Administrador/Instituciones',
  component: InstitucionesPage,
  parameters: {
    router: { initialEntries: ['/administrador/instituciones'] },
  },
  decorators: [
    (Story) => (
      <SessionProvider>
        <Story />
      </SessionProvider>
    ),
  ],
  tags: ['ai-generated'],
} satisfies Meta<typeof InstitucionesPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConInstituciones: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Hospital Demo');
    await expect(canvas.getByRole('button', { name: 'Nueva institución' })).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Acciones de Hospital Demo' }));
    const menu = within(canvasElement.ownerDocument.body);
    await expect(
      menu.getByRole('menuitem', { name: /editar institución hosp-demo/i }),
    ).toBeVisible();
    await expect(
      menu.getByRole('menuitem', { name: /desactivar institución hosp-demo/i }),
    ).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(canvas.getByRole('button', { name: 'Acciones de Laboratorio Sur' }));
    await expect(
      within(canvasElement.ownerDocument.body).getByRole('menuitem', {
        name: /activar institución lab-sur/i,
      }),
    ).toBeVisible();
    await expect(
      canvas.getByText(
        (_, elemento) => elemento?.tagName === 'P' && elemento.textContent === '4 instituciones',
      ),
    ).toBeVisible();
  },
};
