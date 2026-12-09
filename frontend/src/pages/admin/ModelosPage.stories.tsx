import { http, HttpResponse, delay } from 'msw';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within, userEvent } from 'storybook/test';
import { crearHandlers } from '../../mocks/handlers';
import { ModelosPage } from './ModelosPage';

type ModeloStory = {
  id: string;
  nombre: string;
  version: string;
  hash_pesos: string;
  ruta_pesos: string | null;
  activo: boolean;
  creado_en: string;
};

const activoDemo: ModeloStory = {
  id: 'modelo-demo-activo',
  nombre: 'idi-086',
  version: 'v1.0',
  hash_pesos: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
  ruta_pesos: null,
  activo: true,
  creado_en: '2026-05-10T09:00:00Z',
};

const inactivoDemo: ModeloStory = {
  id: 'modelo-demo-inactivo',
  nombre: 'idi-086',
  version: 'v0.9',
  hash_pesos: '0987fedcba6543210987fedcba6543210987fedcba6543210987fedcba654321',
  ruta_pesos: null,
  activo: false,
  creado_en: '2026-04-10T09:00:00Z',
};

const meta = {
  title: 'Aplicación/Administrador/Modelos de IA',
  component: ModelosPage,
  parameters: { router: { initialEntries: ['/administrador/modelos'] } },
  tags: ['ai-generated'],
} satisfies Meta<typeof ModelosPage>;

export default meta;
type Story = StoryObj<typeof meta>;

function handlersModelos(
  escenario: 'lista' | 'vacio' | 'error' | 'cargando' | 'sin-activo' | 'varios-activos',
  iniciales: ModeloStory[] = [activoDemo, inactivoDemo],
) {
  let estado = iniciales.map((modelo) => ({ ...modelo }));
  return [
    http.get(/\/modelos-ia$/, async () => {
      if (escenario === 'cargando') await delay('infinite');
      if (escenario === 'error')
        return HttpResponse.json(
          { error: { code: 'error', message: 'Error de prueba' } },
          { status: 500 },
        );
      if (escenario === 'vacio') return HttpResponse.json([]);
      if (escenario === 'sin-activo') {
        estado = estado.map((modelo) => ({ ...modelo, activo: false }));
      }
      if (escenario === 'varios-activos') estado = estado.map((m) => ({ ...m, activo: true }));
      return HttpResponse.json(estado);
    }),
    http.post(/\/modelos-ia\/[^/]+\/activar$/, async ({ request }) => {
      const id = request.url.split('/').slice(-2)[0];
      estado = estado.map((modelo) => ({ ...modelo, activo: modelo.id === id }));
      const activado = estado.find((modelo) => modelo.id === id);
      return HttpResponse.json(activado);
    }),
    http.post(/\/modelos-ia\/paquetes$/, () =>
      HttpResponse.json({ id: 'paquete-demo' }, { status: 202 }),
    ),
    http.put(
      /\/modelos-ia\/paquetes\/[^/]+\/trozos\/\d+$/,
      () => new HttpResponse(null, { status: 204 }),
    ),
    http.post(/\/modelos-ia\/paquetes\/[^/]+\/cerrar$/, () =>
      HttpResponse.json(
        { ...inactivoDemo, id: 'modelo-nuevo', version: 'v1.1', activo: false },
        { status: 201 },
      ),
    ),
    ...crearHandlers('ok'),
  ];
}

export const Lista: Story = {
  parameters: { msw: { handlers: handlersModelos('lista') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('table', { name: 'Versiones registradas de modelos de IA' });
    const activa = canvas.getByRole('row', { name: /v1\.0/ });
    await expect(within(activa).getByText('Activo')).toBeInTheDocument();
    await expect(canvas.getByText('2 versiones registradas')).toBeInTheDocument();
    await userEvent.click(within(activa).getByRole('button', { name: /ver detalle/i }));
    const detalle = await within(document.body).findByRole('dialog', {
      name: 'Detalle de la versión',
    });
    await expect(
      within(detalle).getByText('a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'),
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(canvas.getByRole('button', { name: 'Activar' }));
    const dialogo = await within(document.body).findByRole('dialog', { name: 'Activar modelo' });
    await expect(within(dialogo).getByText('idi-086 v0.9')).toBeInTheDocument();
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar activación' }));
    await expect(await canvas.findByText('Se activó idi-086 v0.9.')).toBeInTheDocument();
  },
};

export const Vacio: Story = {
  parameters: { msw: { handlers: handlersModelos('vacio', []) } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Aún no hay versiones registradas');
  },
};

export const SinModeloActivo: Story = {
  parameters: { msw: { handlers: handlersModelos('sin-activo') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('No hay ningún modelo activo');
  },
};

export const VariosActivos: Story = {
  parameters: { msw: { handlers: handlersModelos('varios-activos') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Inconsistencia de modelos activos');
  },
};

export const ErrorDeCarga: Story = {
  parameters: { msw: { handlers: handlersModelos('error') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('No se pudieron cargar los modelos');
  },
};

export const Subida: Story = {
  parameters: { msw: { handlers: handlersModelos('lista') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Subir modelo' }));
    const dialogo = await within(document.body).findByRole('dialog', { name: 'Subir modelo' });
    await expect(within(dialogo).getByText('best_bgaunet.keras')).toBeInTheDocument();
    await expect(
      within(dialogo).getByText('El servidor comprobará el contenido del paquete.'),
    ).toBeInTheDocument();
    await expect(within(dialogo).getByLabelText(/^versión/i)).toHaveAttribute(
      'placeholder',
      'v1.0',
    );
  },
};

export const Cargando: Story = {
  parameters: { msw: { handlers: handlersModelos('cargando') } },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Cargando modelos de IA');
  },
};
