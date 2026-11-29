import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardList,
  Database,
  Download,
  Cpu,
  FileText,
  LayoutDashboard,
  Scale,
  Mail,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { Outlet, useNavigate } from 'react-router-dom';
import { Dialog } from '../design-system';
import { Button } from '../design-system/components/atoms/Button';
import { ProfileMenu } from '../design-system/components/molecules/ProfileMenu';
import {
  SidebarLayout,
  type SidebarNavItem,
} from '../design-system/components/organisms/SidebarLayout';
import { ROLE_LABELS, type RoleKey } from '../design-system/tones';
import { useSession } from '../session/SessionContext';
import { homePathFor, ROLES, type Role } from '../session/roles';

const NAV_BY_ROLE: Record<Role, SidebarNavItem[]> = {
  medico: [
    { to: '/medico/pacientes', label: 'Pacientes', icon: Users, group: 'Gestión clínica' },
    {
      to: '/medico/resultados',
      label: 'Resultados',
      icon: FileText,
      group: 'Gestión clínica',
    },
    {
      to: '/medico/historial',
      label: 'Historial',
      icon: ClipboardList,
      group: 'Gestión clínica',
    },
    { to: '/medico/inferencia', label: 'Inferencia', icon: Activity, group: 'Apoyo de IA' },
    {
      to: '/medico/comparacion',
      label: 'Comparación',
      icon: LayoutDashboard,
      group: 'Apoyo de IA',
    },
  ],
  investigador: [
    {
      to: '/investigador/cohortes',
      label: 'Cohortes',
      icon: LayoutDashboard,
      group: 'Datos',
    },
    { to: '/investigador/datasets', label: 'Datasets', icon: Database, group: 'Datos' },
    {
      to: '/investigador/predicciones',
      label: 'Predicciones',
      icon: FileText,
      group: 'Evaluación',
    },
    { to: '/investigador/metricas', label: 'Métricas', icon: Activity, group: 'Evaluación' },
    { to: '/investigador/errores', label: 'Errores', icon: AlertTriangle, group: 'Evaluación' },
    {
      to: '/investigador/exportaciones',
      label: 'Exportaciones',
      icon: Download,
      group: 'Resultados',
    },
  ],
  administrador: [
    { to: '/administrador/tablero', label: 'Tablero', icon: LayoutDashboard },
    {
      to: '/administrador/usuarios',
      label: 'Usuarios',
      icon: Users,
      group: 'Organización',
    },
    {
      to: '/administrador/instituciones',
      label: 'Instituciones',
      icon: Building2,
      group: 'Organización',
    },
    {
      to: '/administrador/roles',
      label: 'Roles y permisos',
      icon: ShieldCheck,
      group: 'Organización',
    },
    { to: '/administrador/modelos', label: 'Modelos de IA', icon: Cpu, group: 'Sistema' },
    { to: '/administrador/correo', label: 'Correo', icon: Mail, group: 'Sistema' },
    {
      to: '/administrador/auditoria',
      label: 'Auditoría',
      icon: ClipboardList,
      group: 'Cumplimiento',
    },
    { to: '/administrador/derechos', label: 'Derechos', icon: Scale, group: 'Cumplimiento' },
  ],
};

export function AppShell() {
  const { usuario, roles, rolActivo, logout, cambiarRolActivo, sesionPorExpirar, renovarSesion } =
    useSession();
  const navigate = useNavigate();

  if (!rolActivo || !usuario) return null;

  const rolesDisponibles = ROLES.filter((r) => roles.includes(r));

  return (
    <SidebarLayout
      navItems={NAV_BY_ROLE[rolActivo]}
      footerNavItems={[{ to: '/perfil', label: 'Mi perfil', icon: UserRound }]}
      navLabel="Navegación principal"
      roleLabel={ROLE_LABELS[rolActivo as RoleKey]}
      sessionInfo={
        <ProfileMenu
          nombre={usuario.nombre ?? usuario.correo ?? 'Cuenta'}
          rolActivo={rolActivo as RoleKey}
          opciones={rolesDisponibles.map((r) => ({
            value: r,
            label: ROLE_LABELS[r as RoleKey],
          }))}
          onCambiarRol={async (valor) => {
            await cambiarRolActivo(valor as Role);
            navigate(homePathFor(valor as Role));
          }}
          onCerrarSesion={async () => {
            await logout();
            navigate('/login');
          }}
        />
      }
    >
      <Dialog
        open={sesionPorExpirar}
        onOpenChange={() => undefined}
        title="Tu sesión está por expirar"
        description="Por inactividad, la sesión se cerrará en menos de un minuto. Continúa si sigues trabajando."
        footer={
          <>
            <Button
              variant="outline"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              Cerrar sesión
            </Button>
            <Button onClick={() => void renovarSesion()}>Continuar sesión</Button>
          </>
        }
      />
      <Outlet />
    </SidebarLayout>
  );
}
