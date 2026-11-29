import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../atoms/Button';
import { Input } from '../atoms/Input';
import { Label } from '../atoms/Label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../atoms/Table';
import { DataPanel } from './DataPanel';

const FILAS = [
  { nombre: 'Ana Torres', institucion: 'Hospital Sintético Norte', estado: 'Activo' },
  { nombre: 'Luis Mera', institucion: 'Clínica Sintética Sur', estado: 'Inactivo' },
];

function TablaDemo() {
  return (
    <Table caption="Usuarios sintéticos de demostración" containerClassName="rounded-none">
      <TableHeader>
        <TableRow>
          <TableHead>Nombre</TableHead>
          <TableHead>Institución</TableHead>
          <TableHead className="w-24">Estado</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {FILAS.map((fila) => (
          <TableRow key={fila.nombre}>
            <TableCell className="font-medium text-foreground">{fila.nombre}</TableCell>
            <TableCell>{fila.institucion}</TableCell>
            <TableCell>{fila.estado}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const meta = {
  title: 'Sistema de diseño/Organismos/DataPanel',
  component: DataPanel,
  args: {
    children: <TablaDemo />,
  },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof DataPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ConFiltrosYPie: Story = {
  args: {
    filters: (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex w-full flex-col gap-1 sm:w-80">
          <Label htmlFor="data-panel-busqueda" className="text-small font-medium">
            Buscar usuario
          </Label>
          <Input id="data-panel-busqueda" placeholder="Nombre o correo" />
        </div>
        <Button variant="secondary">Limpiar filtros</Button>
      </div>
    ),
    footer: <p className="text-small text-muted-foreground">2 usuarios</p>,
  },
};

export const SinFiltros: Story = {
  args: {
    footer: <p className="text-small text-muted-foreground">2 usuarios</p>,
  },
};

export const SoloContenido: Story = {};

export const Vacio: Story = {
  args: {
    children: (
      <p className="px-4 py-12 text-center text-sm text-muted-foreground">
        Todavía no hay usuarios registrados.
      </p>
    ),
  },
};
