import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardList,
  Cpu,
  Database,
  Download,
  FileText,
  Home,
  LayoutDashboard,
  Mail,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { fn } from 'storybook/test';
import { Button } from '../atoms/Button';
import { Callout } from '../molecules/Callout';
import { PageHeader } from '../molecules/PageHeader';
import { SidebarLayout, type SidebarLayoutProps, type SidebarNavItem } from './SidebarLayout';

function SidebarLayoutStory(props: SidebarLayoutProps) {
  return <SidebarLayout {...props} />;
}

const meta = {
  title: 'Sistema de diseño/Organismos/SidebarLayout',
  component: SidebarLayout,
  args: {
    navItems: [
      { to: '/', label: 'Inicio', icon: Home, end: true, group: 'Gestión clínica' },
      { to: '/registros', label: 'Registros', icon: FileText, group: 'Gestión clínica' },
      { to: '/actividad', label: 'Actividad', icon: Activity, group: 'Apoyo de IA' },
    ],
    navLabel: 'Navegación de demostración',
    roleLabel: 'Médico',
    sessionInfo: <span>Ana García</span>,
    sessionActions: (
      <Button variant="outline" className="w-full" onClick={fn()}>
        Cerrar sesión
      </Button>
    ),
    children: (
      <div className="space-y-6">
        <PageHeader
          title="Inicio"
          description="Vista de demostración del marco de la aplicación."
        />
      </div>
    ),
  },
  parameters: { a11y: { test: 'error' } },
  tags: ['ai-generated'],
} satisfies Meta<typeof SidebarLayout>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Escritorio: Story = {
  render: (args) => <SidebarLayoutStory {...args} />,
  args: {
    children: (
      <div className="space-y-6">
        <PageHeader
          title="Registros sintéticos"
          description="Contenido desplazable dentro del marco."
        />
        {Array.from({ length: 5 }, (_, index) => (
          <Callout key={index} tone="neutral" title={`Sección ${index + 1}`}>
            Elemento de ejemplo para comprobar el flujo de navegación.
          </Callout>
        ))}
      </div>
    ),
  },
};
export const ContenidoLargo: Story = {
  render: (args) => <SidebarLayoutStory {...args} />,
  args: {
    children: (
      <div className="space-y-6">
        <PageHeader
          title="Registros sintéticos extensos"
          description="Contenido desplazable más largo dentro del marco."
        />
        {Array.from({ length: 10 }, (_, index) => (
          <Callout key={index} tone="neutral" title={`Sección extendida ${index + 1}`}>
            Elemento de ejemplo adicional para comprobar el flujo de navegación con más altura.
          </Callout>
        ))}
      </div>
    ),
  },
};
export const Playground: Story = {};

const NAV_DEMO: Record<'Médico' | 'Investigador' | 'Administrador', SidebarNavItem[]> = {
  Médico: [
    { to: '/demo/pacientes', label: 'Pacientes', icon: Users, group: 'Gestión clínica' },
    { to: '/demo/resultados', label: 'Resultados', icon: FileText, group: 'Gestión clínica' },
    {
      to: '/demo/historial',
      label: 'Historial',
      icon: ClipboardList,
      group: 'Gestión clínica',
    },
    {
      to: '/demo/comparacion',
      label: 'Comparación',
      icon: LayoutDashboard,
      group: 'Apoyo de IA',
    },
    { to: '/demo/inferencia', label: 'Inferencia', icon: Activity, group: 'Apoyo de IA' },
  ],
  Investigador: [
    { to: '/demo/cohortes', label: 'Cohortes', icon: LayoutDashboard, group: 'Datos' },
    { to: '/demo/predicciones', label: 'Predicciones', icon: FileText, group: 'Datos' },
    { to: '/demo/datasets', label: 'Datasets', icon: Database, group: 'Datos' },
    { to: '/demo/metricas', label: 'Métricas', icon: Activity, group: 'Evaluación' },
    { to: '/demo/errores', label: 'Errores', icon: AlertTriangle, group: 'Evaluación' },
    {
      to: '/demo/exportaciones',
      label: 'Exportaciones',
      icon: Download,
      group: 'Resultados',
    },
  ],
  Administrador: [
    { to: '/demo/tablero', label: 'Tablero', icon: LayoutDashboard },
    {
      to: '/demo/usuarios',
      label: 'Usuarios',
      icon: Users,
      group: 'Acceso y organización',
    },
    {
      to: '/demo/instituciones',
      label: 'Instituciones',
      icon: Building2,
      group: 'Acceso y organización',
    },
    { to: '/demo/roles', label: 'Roles', icon: ShieldCheck, group: 'Sistema' },
    { to: '/demo/modelos', label: 'Modelos de IA', icon: Cpu, group: 'Sistema' },
    { to: '/demo/correo', label: 'Correo', icon: Mail, group: 'Sistema' },
    {
      to: '/demo/auditoria',
      label: 'Auditoría',
      icon: ClipboardList,
      group: 'Cumplimiento',
    },
    { to: '/demo/derechos', label: 'Derechos', icon: Scale, group: 'Cumplimiento' },
  ],
};

function MarcoRol({ rol }: { rol: keyof typeof NAV_DEMO }) {
  return (
    <SidebarLayout
      navItems={NAV_DEMO[rol]}
      roleLabel={rol}
      sessionInfo={<span>Cuenta sintética</span>}
    >
      <PageHeader
        title={`Área de ${rol.toLowerCase()}`}
        description="Vista de demostración con datos sintéticos."
      />
    </SidebarLayout>
  );
}

export const MarcoMedico: Story = { render: () => <MarcoRol rol="Médico" /> };
export const MarcoInvestigador: Story = { render: () => <MarcoRol rol="Investigador" /> };
export const MarcoAdministrador: Story = { render: () => <MarcoRol rol="Administrador" /> };
