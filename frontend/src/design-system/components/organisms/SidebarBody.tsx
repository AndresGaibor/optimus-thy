import { LogOut, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { BrandMark } from '../atoms/BrandMark';

/** Elemento de navegación del marco lateral. */
export interface SidebarNavItem {
  /** Ruta interna de destino. */
  to: string;
  /** Texto del enlace. */
  label: string;
  /** Icono opcional del elemento. */
  icon?: LucideIcon | undefined;
  /** Coincidencia exacta de ruta para el estado activo. */
  end?: boolean | undefined;
  /** Rutas adicionales que identifican este destino (p. ej. un detalle bajo otra ruta). */
  activeWhen?: ((pathname: string) => boolean) | undefined;
  /** Grupo visible sobre el elemento; los consecutivos con el mismo valor comparten título. */
  group?: string | undefined;
}

/** Propiedades del cuerpo compartido entre escritorio y móvil. */
export interface SidebarBodyProps {
  /** Elementos de la navegación principal. */
  navItems: SidebarNavItem[];
  /** Nombre accesible de la navegación. */
  navLabel: string;
  /** Identidad de la sesión. */
  sessionInfo?: ReactNode | undefined;
  /** Acciones de sesión. */
  sessionActions?: ReactNode | undefined;
  /** Enlaces utilitarios bajo la navegación, antes del control de cuenta. */
  footerNavItems?: SidebarNavItem[] | undefined;
  /** Marca opcional; por defecto, `BrandMark`. */
  brand?: ReactNode | undefined;
  /** Etiqueta del rol mostrada bajo la marca. */
  roleLabel?: string | undefined;
  /** Acción de cambio de rol. */
  onRoleChange?: (() => void) | undefined;
  /** Etiqueta de la acción de cambio de rol. */
  roleChangeLabel?: string | undefined;
  /** Cierre del menú móvil al navegar. */
  onNavigate?: (() => void) | undefined;
}

function SidebarLink({
  to,
  label,
  icon: Icon,
  end,
  activeWhen,
  onNavigate,
}: SidebarNavItem & { onNavigate?: (() => void) | undefined }) {
  const { pathname } = useLocation();
  const forzado = activeWhen?.(pathname) ?? false;
  const clases = (activo: boolean) =>
    cn(
      'group flex min-h-9 items-center gap-2.5 rounded-control px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-accent',
      activo
        ? 'bg-sidebar-active font-semibold text-sidebar-active-fg'
        : 'font-normal text-sidebar-muted hover:bg-sidebar-active/60 hover:text-sidebar-fg',
    );
  const contenido = (activo: boolean) => (
    <>
      {Icon ? (
        <Icon
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 transition-colors',
            activo ? 'text-sidebar-accent' : 'text-sidebar-muted group-hover:text-sidebar-fg',
          )}
        />
      ) : null}
      <span className="truncate">{label}</span>
    </>
  );

  // NavLink solo anuncia aria-current para su propia coincidencia de ruta.
  // Una ruta contextual debe anunciar también el destino activo a lectores de pantalla.
  if (forzado) {
    return (
      <Link to={to} aria-current="page" className={clases(true)} onClick={onNavigate}>
        {contenido(true)}
      </Link>
    );
  }

  return (
    <NavLink
      to={to}
      {...(end !== undefined ? { end } : {})}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      className={({ isActive }) => clases(isActive)}
    >
      {({ isActive }) => contenido(isActive)}
    </NavLink>
  );
}

/**
 * Cuerpo interno compartido por la barra lateral de escritorio y el cajón móvil.
 *
 * ## Cuándo usarlo
 * Solo desde `SidebarLayout`; no es un componente de página.
 * ## Cuándo no usarlo
 * No lo uses suelto en una página ni para decidir permisos.
 * ## Anatomía
 * Marca con rol, navegación agrupada, enlaces utilitarios y pie con sesión, cambio de rol y acciones.
 * ## Accesibilidad
 * La navegación conserva `aria-label`; `NavLink` marca el destino activo con `aria-current="page"`; los grupos se anuncian como texto y el foco visible usa el anillo global.
 * ## Responsive
 * Ocupa el ancho de la barra (232 px) en escritorio y el ancho del cajón (máx. 20rem u 85vw) en móvil; los ítems no cambian de tamaño.
 */
export function SidebarBody({
  navItems,
  navLabel,
  sessionInfo,
  sessionActions,
  footerNavItems,
  brand,
  roleLabel,
  onRoleChange,
  roleChangeLabel = 'Cambiar rol',
  onNavigate,
}: SidebarBodyProps) {
  return (
    <div className="flex h-full flex-col gap-4 px-3 pb-4 pt-5 text-sidebar-fg">
      <div className="flex min-h-14 items-center border-b border-sidebar-border px-2 pb-4">
        {brand ?? <BrandMark subtitle={roleLabel} />}
      </div>
      <nav aria-label={navLabel} className="min-h-0 flex-1 overflow-y-auto">
        <ul className="flex flex-col gap-0.5">
          {navItems.map(({ to, label, icon: Icon, end, group, activeWhen }, index) => {
            const previousGroup = index > 0 ? navItems[index - 1]?.group : undefined;
            return (
              <li key={to || `nav-${index}`} className="flex flex-col gap-0.5">
                {group !== undefined && group !== previousGroup ? (
                  <span className="block px-2.5 pb-1 pt-4 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-sidebar-muted">
                    {group}
                  </span>
                ) : null}
                <SidebarLink
                  to={to}
                  label={label}
                  icon={Icon}
                  end={end}
                  activeWhen={activeWhen}
                  onNavigate={onNavigate}
                />
              </li>
            );
          })}
        </ul>
      </nav>
      {footerNavItems?.length ? (
        <nav aria-label="Enlaces de cuenta" className="border-t border-sidebar-border pt-3">
          <ul className="flex flex-col gap-0.5">
            {footerNavItems.map((item) => (
              <li key={item.to}>
                <SidebarLink {...item} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="flex flex-col gap-2 border-t border-sidebar-border pt-4">
        {sessionInfo ? <div className="text-sm text-sidebar-muted">{sessionInfo}</div> : null}
        {onRoleChange ? (
          <button
            type="button"
            onClick={onRoleChange}
            className="flex min-h-8.5 w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-sm font-normal text-sidebar-muted hover:bg-sidebar-active hover:text-sidebar-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <LogOut aria-hidden="true" className="size-4 shrink-0" />
            {roleChangeLabel}
          </button>
        ) : null}
        {sessionActions}
      </div>
    </div>
  );
}
