import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { CorreoPage } from './CorreoPage';

const meta = {
  title: 'Aplicación/Administrador/Correo (TES-377)',
  component: CorreoPage,
  parameters: {
    router: { initialEntries: ['/administrador/correo'] },
  },
  tags: ['ai-generated'],
} satisfies Meta<typeof CorreoPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConConfiguracion: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('heading', { name: 'Correo' }, { timeout: 8000 });
    await canvas.findByLabelText('Usuario SMTP', undefined, { timeout: 8000 });
    await expect(canvas.getByLabelText('Usuario SMTP')).toHaveValue('ana.garcia@example.test');
    await expect(canvas.getByLabelText('Contraseña')).toHaveValue('');
    await expect(canvas.getByLabelText('Contraseña')).toHaveAttribute('placeholder', 'Sin cambios');
    await expect(
      canvas.getByText(/déjala vacía para conservar la contraseña guardada/i),
    ).toBeInTheDocument();
    await expect(canvas.getByText('Contraseña almacenada')).toBeInTheDocument();
    await expect(canvas.getByText('Correo activo')).toBeInTheDocument();
  },
};

export const SinConfigurar: Story = {
  parameters: { msw: { handlers: crearHandlers('vacio') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('heading', { name: 'Correo' }, { timeout: 8000 });
    await canvas.findByLabelText('Usuario SMTP', undefined, { timeout: 8000 });
    await expect(canvas.getByLabelText('Usuario SMTP')).toHaveValue('');
    await expect(
      canvas.getByText(/contraseña de aplicación de 16 caracteres/i),
    ).toBeInTheDocument();
    await expect(canvas.getByText('Sin contraseña almacenada')).toBeInTheDocument();
    await expect(canvas.getByText('Correo inactivo')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: /^enviar prueba$/i })).toBeDisabled();
    await expect(
      canvas.getByText(/activa el correo saliente y guarda los cambios/i),
    ).toBeInTheDocument();
  },
};

export const ConCambiosSinGuardar: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const nombre = await canvas.findByLabelText('Nombre del remitente', undefined, {
      timeout: 8000,
    });
    await userEvent.type(nombre, ' Soporte');
    await expect(canvas.getByText('Cambios sin guardar')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: /guardar cambios/i })).toBeEnabled();
    await expect(canvas.getByRole('button', { name: /^enviar prueba$/i })).toBeDisabled();
    await expect(
      canvas.getByText(/guarda o descarta los cambios antes de enviar una prueba/i),
    ).toBeInTheDocument();
  },
};

export const ConPlantilla: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('heading', { name: 'Correo' }, { timeout: 8000 });
    await userEvent.click(
      await canvas.findByRole('tab', { name: 'Plantilla de correo' }, { timeout: 8000 }),
    );
    await expect(await canvas.findByLabelText('Asunto', undefined, { timeout: 8000 })).toHaveValue(
      'Restablece tu contraseña en OPTIMUS-THY',
    );
    await expect(canvas.getByLabelText('Mensaje')).toHaveValue(
      'Recibimos una solicitud para restablecer la contraseña de tu cuenta.',
    );
    const marco = await canvas.findByTitle('Vista previa del correo', undefined, {
      timeout: 8000,
    });
    await expect(marco).toBeInTheDocument();
    await expect(canvas.getByText('Plantilla de fábrica')).toBeInTheDocument();
    await expect(canvas.getByText(/usando la plantilla de fábrica/i)).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: /restaurar plantilla de fábrica/i }),
    ).toBeDisabled();
  },
};

export const PlantillaConCambios: Story = {
  parameters: { msw: { handlers: crearHandlers('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('heading', { name: 'Correo' }, { timeout: 8000 });
    await userEvent.click(
      await canvas.findByRole('tab', { name: 'Plantilla de correo' }, { timeout: 8000 }),
    );
    const mensaje = await canvas.findByLabelText('Mensaje', undefined, { timeout: 8000 });
    await userEvent.type(mensaje, ' Texto nuevo.');
    await expect(canvas.getByText('Cambios sin guardar')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: /guardar plantilla/i })).toBeEnabled();
    await expect(canvas.getByRole('button', { name: /^enviar prueba$/i })).toBeDisabled();
    await expect(
      canvas.getByText(/guarda o descarta los cambios de la plantilla/i),
    ).toBeInTheDocument();
  },
};

export const ErrorDeCarga: Story = {
  parameters: { msw: { handlers: crearHandlers('error') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/no se pudo cargar/i, undefined, { timeout: 8000 });
    await expect(canvas.getByRole('heading', { name: 'Correo' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  },
};
