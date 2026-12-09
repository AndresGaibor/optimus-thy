import { Tabs, TabsContent, TabsList, TabsTrigger } from '@radix-ui/react-tabs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useSearchParams } from 'react-router-dom';
import { expect, it } from 'vitest';

function normalizar(valor: string | null) {
  return valor === 'resultados' ? 'resultados' : 'ecografias';
}

function Sonda() {
  const [parametros, setParametros] = useSearchParams();
  const tab = normalizar(parametros.get('tab'));
  return (
    <Tabs
      value={tab}
      onValueChange={(valor) => {
        const siguientes = new URLSearchParams(parametros);
        if (valor === 'ecografias') siguientes.delete('tab');
        else siguientes.set('tab', valor);
        setParametros(siguientes, { replace: true });
      }}
    >
      <TabsList aria-label="Secciones">
        <TabsTrigger value="ecografias">Ecografías</TabsTrigger>
        <TabsTrigger value="resultados">Resultados</TabsTrigger>
      </TabsList>
      <TabsContent value="ecografias">
        <p>Ecografías del caso</p>
      </TabsContent>
      <TabsContent value="resultados">
        <p>Resultados del caso</p>
      </TabsContent>
    </Tabs>
  );
}

it('sonda: tabs controladas por la URL', async () => {
  const usuario = userEvent.setup();
  render(
    <MemoryRouter initialEntries={['/x?tab=resultados']}>
      <Sonda />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Resultados del caso')).toBeInTheDocument();
  await usuario.click(screen.getByRole('tab', { name: 'Ecografías' }));
  expect(await screen.findByText('Ecografías del caso')).toBeInTheDocument();
});
