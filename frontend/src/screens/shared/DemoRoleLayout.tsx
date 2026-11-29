import {
  Activity,
  BarChart3,
  ClipboardList,
  FileText,
  Image,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { RoleKey } from '../../design-system/tones';
import { ROLE_LABELS } from '../../design-system/tones';
import { Button } from '../../design-system/components/atoms/Button';
import {
  SidebarLayout,
  type SidebarNavItem,
} from '../../design-system/components/organisms/SidebarLayout';
import { useConShell } from './shell';
const NAVIGATION: Record<RoleKey, SidebarNavItem[]> = {
  medico: [
    {
      to: '/doctor/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      end: true,
      group: 'Gestión clínica',
    },
    { to: '/doctor/patients', label: 'Pacientes', icon: Users, group: 'Gestión clínica' },
    { to: '/doctor/records', label: 'Fichas clínicas', icon: FileText, group: 'Gestión clínica' },
    { to: '/doctor/images', label: 'Imágenes', icon: Image, group: 'Gestión clínica' },
    { to: '/doctor/results', label: 'Resultados', icon: BarChart3, group: 'Gestión clínica' },
    { to: '/doctor/inference', label: 'Inferencia IA', icon: Activity, group: 'Apoyo de IA' },
  ],
  investigador: [
    {
      to: '/researcher/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      end: true,
      group: 'Datos',
    },
    { to: '/researcher/cohorts', label: 'Cohortes', icon: Users, group: 'Datos' },
    { to: '/researcher/datasets', label: 'Datasets', icon: ClipboardList, group: 'Datos' },
    { to: '/researcher/metrics', label: 'Métricas IA', icon: BarChart3, group: 'Evaluación' },
    {
      to: '/researcher/error-analysis',
      label: 'Análisis de errores',
      icon: Activity,
      group: 'Evaluación',
    },
    {
      to: '/researcher/audit',
      label: 'Auditoría de modelos',
      icon: ShieldCheck,
      group: 'Resultados',
    },
  ],
  administrador: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Usuarios', icon: Users, group: 'Acceso y organización' },
    {
      to: '/admin/roles',
      label: 'Roles y permisos',
      icon: ShieldCheck,
      group: 'Acceso y organización',
    },
    { to: '/admin/settings', label: 'Configuración', icon: Settings, group: 'Sistema' },
    { to: '/admin/audit', label: 'Auditoría', icon: ClipboardList, group: 'Cumplimiento' },
  ],
};

export interface DemoRoleLayoutProps {
  role: RoleKey;
  onSignOut?: () => void;
  children: ReactNode;
}

export function DemoRoleLayout({ role, onSignOut, children }: DemoRoleLayoutProps) {
  const conShell = useConShell();
  if (!conShell) return <>{children}</>;
  return (
    <SidebarLayout
      navItems={NAVIGATION[role]}
      navLabel={`Navegación de ${role}`}
      sessionActions={
        onSignOut ? (
          <Button variant="outline" size="sm" className="w-full" onClick={onSignOut}>
            Cerrar sesión
          </Button>
        ) : null
      }
      roleLabel={ROLE_LABELS[role]}
    >
      {children}
    </SidebarLayout>
  );
}
