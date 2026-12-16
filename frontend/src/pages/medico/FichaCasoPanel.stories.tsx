import type { Meta, StoryObj } from '@storybook/react-vite';
import { http, HttpResponse } from 'msw';
import { expect, userEvent, within } from 'storybook/test';
import { crearHandlersFicha } from '../../mocks/ficha';
import { FichaCasoPanel } from './FichaCasoPanel';

const ESTADO_CON_DATOS = {
  caso_id: 'caso-demo',
  registrada: true,
  cerrada_en: null,
  cerrada_por_id: null,
  cerrada_por_nombre: null,
  ficha: {
    caso_id: 'caso-demo',
    tsh: '2.300',
    tsh_unidad: 'µUI/mL',
    tsh_fecha: null,
    t3: null,
    t3_unidad: null,
    t3_fecha: null,
    t4: null,
    t4_unidad: null,
    t4_fecha: null,
    tamano_nodulo_mm: '12.5',
    lateralidad: 'derecho',
    edad_anios: 46,
    sexo: 'femenino',
    antecedente_familiar_cancer_tiroideo: true,
    composicion_nodulo: 'mixto',
    ecogenicidad: 'hipoecoico',
    forma_nodulo: 'mas_ancha_que_alta',
    margenes_nodulo: 'lobulados',
    focos_ecogenicos: ['macrocalcificaciones'],
    tirads_puntaje: 7,
    tirads: 'TR4',
    bethesda: 'II',
    resultado_histopatologico: 'benigno',
    estado_malignidad: 'benigno',
    cie10: null,
    tipo_diagnostico: null,
    tipo_consulta: null,
  },
};

const HISTORIAL_VACIO = { total: 0, items: [] };

const meta = {
  title: 'Aplicación/Médico/Caso/Ficha',
  component: FichaCasoPanel,
  args: { casoId: 'caso-demo', codigoCaso: 'CASO-0001' },
  tags: ['ai-generated'],
} satisfies Meta<typeof FichaCasoPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ConDatos: Story = {
  parameters: { msw: { handlers: crearHandlersFicha('ok') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sexo = await canvas.findByLabelText('Sexo');
    await expect(sexo).toHaveValue('femenino');
    await expect(canvas.getByText('46 años')).toBeInTheDocument();
    await expect(canvas.getByLabelText('Puntaje calculado')).toHaveValue('5');

    await userEvent.selectOptions(sexo, 'masculino');
    await userEvent.click(canvas.getByRole('button', { name: 'Guardar cambios' }));
    await canvas.findByText('Ficha guardada. Versión 2.');
  },
};

export const FichaCerrada: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(/\/casos\/[^/]+\/ficha$/, () =>
          HttpResponse.json({
            ...ESTADO_CON_DATOS,
            cerrada_en: '2026-12-09T10:00:00Z',
            cerrada_por_id: 'usuario-demo',
            cerrada_por_nombre: 'Equipo médico',
          }),
        ),
        http.get(/\/casos\/[^/]+\/ficha\/historial$/, () => HttpResponse.json(HISTORIAL_VACIO)),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/La ficha está cerrada/);
    await expect(canvas.getByLabelText('Sexo')).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  },
};

export const ErrorDeValidacion: Story = {
  parameters: { msw: { handlers: crearHandlersFicha('validacion') } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const estado = await canvas.findByLabelText('Estado de malignidad del nódulo');
    await userEvent.selectOptions(estado, 'maligno');
    await userEvent.click(canvas.getByRole('button', { name: 'Guardar cambios' }));
    await canvas.findByText(/se requiere Bethesda V o VI/);
    await expect(estado).toHaveValue('maligno');
  },
};

export const SinRegistrar: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(/\/casos\/[^/]+\/ficha$/, () =>
          HttpResponse.json({
            caso_id: 'caso-demo',
            registrada: false,
            cerrada_en: null,
            cerrada_por_id: null,
            cerrada_por_nombre: null,
            ficha: null,
          }),
        ),
        http.get(/\/casos\/[^/]+\/ficha\/historial$/, () => HttpResponse.json(HISTORIAL_VACIO)),
        http.patch(/\/casos\/[^/]+\/ficha$/, () => HttpResponse.json(ESTADO_CON_DATOS)),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/La ficha aún no está registrada/);
    await userEvent.selectOptions(canvas.getByLabelText('Sexo'), 'femenino');
    await expect(canvas.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
  },
};
