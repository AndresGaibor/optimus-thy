import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Label } from './Label';
import { Radio } from './Radio';

const meta = {
  title: 'Sistema de diseño/Átomos/Radio',
  component: Radio,
  args: { name: 'opcion-demo', value: 'a' },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof Radio>;
export default meta;

type Story = StoryObj<typeof meta>;

function GrupoDemo() {
  const [valor, setValor] = useState('a');
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Opción</legend>
      {['a', 'b'].map((opcion) => (
        <div key={opcion} className="flex items-center gap-2">
          <Radio
            id={`radio-${opcion}`}
            name="grupo-demo"
            value={opcion}
            checked={valor === opcion}
            onChange={(evento) => setValor(evento.target.value)}
          />
          <Label htmlFor={`radio-${opcion}`}>Alternativa {opcion.toUpperCase()}</Label>
        </div>
      ))}
    </fieldset>
  );
}

export const Normal: Story = { render: () => <GrupoDemo /> };
export const Deshabilitado: Story = {
  args: {
    id: 'radio-deshabilitado',
    disabled: true,
    defaultChecked: true,
    'aria-label': 'Opción deshabilitada',
  },
};
export const ConError: Story = {
  args: { id: 'radio-error', 'aria-invalid': true, 'aria-label': 'Opción con error' },
};
